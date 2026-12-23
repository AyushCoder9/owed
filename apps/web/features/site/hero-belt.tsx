"use client";
import type { Sample } from "@owed/samples";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";

const Belt = dynamic(() => import("../../scene/belt"), { ssr: false });

const reduced = "(prefers-reduced-motion: reduce)";
export const useReducedMotion = () =>
  useSyncExternalStore(
    (f) => {
      const m = matchMedia(reduced);
      m.addEventListener("change", f);
      return () => m.removeEventListener("change", f);
    },
    () => matchMedia(reduced).matches,
    () => false,
  );

function canDraw(): boolean {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return false;
  // The still belt is better than a slow one, so machines without a graphics chip keep it.
  const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  const chip = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return gl !== null && !/swiftshader|llvmpipe|software|basic render/i.test(chip);
}

/** Real buttons on a drawn belt first. The 3D belt arrives later and moves the same buttons. */
export function HeroBelt({ samples, onPick }: { samples: Sample[]; onPick: (id: string) => void }) {
  const { t } = useLang();
  const box = useRef<HTMLDivElement>(null);
  const labels = useRef(new Map<string, HTMLElement>());
  const hovered = useRef<string | null>(null);
  const [load, setLoad] = useState(false);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(true);
  const still = useReducedMotion();

  useEffect(() => {
    if (!canDraw()) return;
    const start = () => setLoad(true);
    // Wait until the page can already be used.
    const id = "requestIdleCallback" in window ? requestIdleCallback(start, { timeout: 2500 }) : setTimeout(start, 600);
    return () => ("cancelIdleCallback" in window ? cancelIdleCallback(id as number) : clearTimeout(id as number));
  }, []);
  useEffect(() => {
    if (!box.current) return;
    const seen = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)));
    seen.observe(box.current);
    return () => seen.disconnect();
  }, []);

  return (
    <div className="belt" ref={box} data-ready={ready}>
      {load && (
        <Belt
          samples={samples}
          labels={labels}
          hovered={hovered}
          onPick={onPick}
          visible={visible}
          still={still}
          onReady={() => setReady(true)}
          onSlow={() => {
            setLoad(false);
            setReady(false);
          }}
        />
      )}
      <ul className="belt-items">
        {samples.map((s, i) => (
          <li
            key={s.id}
            style={{ "--i": i } as React.CSSProperties}
            ref={(el) => {
              if (el) labels.current.set(s.id, el);
            }}
          >
            <button
              type="button"
              className="belt-tag"
              onClick={() => onPick(s.id)}
              onPointerEnter={() => {
                hovered.current = s.id;
              }}
              onPointerLeave={() => {
                hovered.current = null;
              }}
              onFocus={() => {
                hovered.current = s.id;
              }}
              onBlur={() => {
                hovered.current = null;
              }}
            >
              <span>{t(s.label)}</span>
              <Icon name="arrow" size={18} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
