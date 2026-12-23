"use client";
import type { Doc, FactKey, FactMap } from "@owed/core";
import { factDef } from "@owed/core";
import { type ReactNode, useEffect, useRef } from "react";
import { useLang } from "../../lib/i18n";

type Mark = { key: FactKey; start: number; end: number };

/** Shows a document's text with the words behind each fact marked in place. */
export function Paper({
  doc,
  facts,
  active,
  onPick,
  scanning,
}: {
  doc: Doc;
  facts: FactMap;
  active: FactKey | null;
  onPick: (k: FactKey | null) => void;
  scanning?: boolean;
}) {
  const { t } = useLang();
  const box = useRef<HTMLDivElement>(null);
  const marks: Mark[] = (Object.entries(facts) as [FactKey, NonNullable<FactMap[FactKey]>][])
    .flatMap(([key, f]) =>
      f.span?.docId === doc.id && f.span.end > f.span.start ? [{ key, start: f.span.start, end: f.span.end }] : [],
    )
    .sort((a, b) => a.start - b.start || b.end - a.end);

  useEffect(() => {
    if (!active) return;
    const el = box.current?.querySelector<HTMLElement>(`[data-fact~="${active}"]`);
    // Scroll only inside the sheet, so choosing a fact never moves the whole page.
    if (el && box.current)
      box.current.scrollTo({ top: el.offsetTop - box.current.clientHeight / 2, behavior: "smooth" });
  }, [active]);

  const render = (from: number, to: number): ReactNode[] => {
    const out: ReactNode[] = [];
    let at = from;
    for (const m of marks) {
      if (m.start < at || m.end > to) continue;
      // Several facts can rest on the same words, for example an airline and its flight number.
      const keys = marks.filter((x) => x.start < m.end && x.end > m.start).map((x) => x.key);
      out.push(doc.text.slice(at, m.start));
      out.push(
        <button
          type="button"
          key={m.start}
          data-fact={keys.join(" ")}
          className="mark"
          data-active={active !== null && keys.includes(active)}
          style={{ animationDelay: scanning ? `${(m.start / Math.max(1, doc.text.length)) * 1.3}s` : undefined }}
          onPointerEnter={() => onPick(m.key)}
          onFocus={() => onPick(m.key)}
          onClick={() => onPick(m.key)}
          aria-label={`${keys.map((k) => t(factDef(k).label)).join(", ")}: ${doc.text.slice(m.start, m.end)}`}
        >
          {doc.text.slice(m.start, m.end)}
        </button>,
      );
      at = m.end;
    }
    out.push(doc.text.slice(at, to));
    return out;
  };

  let offset = 0;
  const lines = doc.text.split("\n").map((line) => {
    const start = offset;
    offset += line.length + 1;
    return { line, start, end: start + line.length };
  });
  const chat = doc.kind === "chat" || lines.filter((l) => /^\[?\d{1,2}[/.]\d{1,2}[/.]\d{2,4},/.test(l.line)).length > 1;

  return (
    <div className={`paper ${chat ? "chat" : doc.kind}`} ref={box} data-scanning={scanning || undefined}>
      <p className="paper-name code">{doc.name}</p>
      <div className="paper-body">
        {lines.map((l, i) =>
          l.line.trim() === "" ? (
            <div key={l.start} className="gap" />
          ) : (
            <p
              key={l.start}
              className={chat ? (/\] You:/.test(l.line) ? "bubble me" : "bubble") : i === 0 ? "first" : undefined}
            >
              {render(l.start, l.end)}
            </p>
          ),
        )}
      </div>
      {scanning && <span className="beam" aria-hidden="true" />}
    </div>
  );
}
