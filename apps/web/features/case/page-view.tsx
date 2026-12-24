"use client";
import { type Doc, type FactKey, type FactMap, factDef } from "@owed/core";
import { useEffect, useState } from "react";
import { loadOriginal, restore } from "../../lib/client/originals";
import { useLang } from "../../lib/i18n";

/** Pictures of the original pages, if this device still has them. */
export function usePages(docId: string | undefined, on: boolean, backedUp = false): string[] {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    let made: string[] = [],
      live = true;
    setUrls([]);
    if (docId && on)
      void loadOriginal(docId)
        .then((o) => (o.length || !backedUp ? o : restore(docId)))
        .then((o) => {
          if (!live) return;
          made = o.map((p) => URL.createObjectURL(p));
          setUrls(made);
        });
    return () => {
      live = false;
      for (const u of made) URL.revokeObjectURL(u);
    };
  }, [docId, on, backedUp]);
  return urls;
}

/** The original page with a box drawn over the words behind each fact. */
export function PageView({
  doc,
  pages,
  facts,
  active,
  onPick,
}: {
  doc: Doc;
  pages: string[];
  facts: FactMap;
  active: FactKey | null;
  onPick: (k: FactKey) => void;
}) {
  const { t } = useLang();
  const boxes = (Object.entries(facts) as [FactKey, NonNullable<FactMap[FactKey]>][]).flatMap(([key, f]) =>
    f.span?.docId === doc.id && f.span.end > f.span.start
      ? (doc.words ?? [])
          .filter((w) => w.start < f.span!.end && w.end > f.span!.start)
          .map((w) => {
            // A box can cover a whole printed line, so narrow it to the letters the fact uses.
            const size = Math.max(1, w.end - w.start),
              from = Math.max(0, f.span!.start - w.start) / size,
              to = Math.min(size, f.span!.end - w.start) / size;
            return { key, page: w.page, x: w.x + w.w * from, y: w.y, w: w.w * (to - from), h: w.h };
          })
      : [],
  );
  return (
    <div className="paper pages">
      {pages.map((src, i) => (
        <div key={src} className="page">
          {/* biome-ignore lint/performance/noImgElement: a private file held in memory. */}
          <img src={src} alt={`${doc.name}, ${i + 1}`} />
          {boxes
            .filter((b) => b.page === i)
            .map((b) => (
              <button
                type="button"
                key={`${b.key}-${b.x}-${b.y}`}
                className="box"
                data-active={b.key === active}
                aria-label={t(factDef(b.key).label)}
                onPointerEnter={() => onPick(b.key)}
                onFocus={() => onPick(b.key)}
                onClick={() => onPick(b.key)}
                style={{
                  left: `${b.x * 100 - 0.4}%`,
                  top: `${b.y * 100 - 0.3}%`,
                  width: `${b.w * 100 + 0.8}%`,
                  height: `${b.h * 100 + 0.6}%`,
                }}
              />
            ))}
        </div>
      ))}
    </div>
  );
}
