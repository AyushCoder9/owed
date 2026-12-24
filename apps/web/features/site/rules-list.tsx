"use client";
import { explain } from "@owed/ai";
import { all, CASE_TYPES, Facts, formatDay, prove } from "@owed/core";
import { RULES } from "@owed/rules";
import { useState } from "react";
import { tx, useLang } from "../../lib/i18n";
import { Icon, TYPE_ICON } from "../../ui/icons";
import { Choices } from "../../ui/parts";
import { LawSearch } from "./law-search";

const PLACE = {
  all: tx("Everywhere", "सभी"),
  in: tx("India", "भारत"),
  eu: tx("European Union", "यूरोपीय संघ"),
  us: tx("United States", "अमेरिका"),
  any: tx("Any country", "कोई भी देश"),
};
const CHECK = {
  same: tx("Matches the official page", "आधिकारिक पेज से मेल खाता है"),
  changed: tx("Being rechecked", "फिर जाँचा जा रहा है"),
  unreachable: tx("Checked by hand", "हाथ से जाँचा गया"),
  file: tx("Checked by hand", "हाथ से जाँचा गया"),
} as const;
export type SourceState = Record<string, { status: keyof typeof CHECK; on: string }>;

export function RulesList({ sources }: { sources: SourceState }) {
  const { t, lang } = useLang();
  const [place, setPlace] = useState<keyof typeof PLACE>("all");
  const locale = lang === "hi" ? "hi-IN" : "en-GB";
  const shown = RULES.filter((r) => place === "all" || r.id.startsWith(`${place}.`));
  return (
    <div className="stack" style={{ "--gap": "2rem" } as React.CSSProperties}>
      <div className="stack">
        <h1 className="wide h1">{t(tx("Every rule we use", "हमारा हर नियम"))}</h1>
        <p className="lead">
          {t(
            tx(
              "Each one has dates, an exact quote and a link to the official text.",
              "हर नियम में तारीख़ें, सटीक उद्धरण और आधिकारिक लिंक है।",
            ),
          )}
        </p>
        <LawSearch />
        <Choices
          label={t(tx("Country", "देश"))}
          value={place}
          onChange={(p) => setPlace(p as keyof typeof PLACE)}
          options={(Object.keys(PLACE) as (keyof typeof PLACE)[]).map((k) => ({ id: k, label: t(PLACE[k]) }))}
        />
      </div>
      <div>
        {shown.map((r) => {
          const s = sources[r.source.url];
          return (
            <article key={r.id} id={r.id} className="rule">
              <div className="stack" style={{ "--gap": ".6rem" } as React.CSSProperties}>
                <h2 className="wide h3">{t(r.title)}</h2>
                <p className="small soft row" style={{ "--gap": ".4rem" } as React.CSSProperties}>
                  <Icon name={TYPE_ICON[r.types[0]!]} size={18} />
                  {r.types.map((x) => t(CASE_TYPES[x])).join(", ")}
                </p>
                {r.source.quote && <blockquote>{r.source.quote}</blockquote>}
                <p className="small soft">
                  {r.source.url ? (
                    <a href={r.source.url} target="_blank" rel="noreferrer">
                      {r.source.reference}
                    </a>
                  ) : (
                    r.source.reference
                  )}
                  . {r.source.publisher}.
                </p>
              </div>
              <div className="stack" style={{ "--gap": ".75rem" } as React.CSSProperties}>
                {r.inForce.from > "1950" && (
                  <p className="num">
                    <b>{t(tx("In force", "लागू"))}</b> {formatDay(r.inForce.from, locale)}{" "}
                    {r.inForce.to
                      ? `${t(tx("until", "से"))} ${formatDay(r.inForce.to, locale)}`
                      : t(tx("onwards", "से आगे"))}
                  </p>
                )}
                <ul className="checks plain">
                  {explain(prove(all(r.when), new Facts({}, "2026-01-01")), lang).map((l) => (
                    <li key={l.id}>
                      <Icon name="arrow" size={16} />
                      <span>{l.text}</span>
                    </li>
                  ))}
                </ul>
                <p>
                  <b>{t(r.remedy)}</b>
                </p>
                {r.notes?.map((n) => (
                  <p key={n.en} className="small soft">
                    {t(n)}
                  </p>
                ))}
                {r.source.copy && (
                  <p className="small soft">
                    <Icon name="check" size={16} style={{ display: "inline", verticalAlign: "-.2em" }} />{" "}
                    {t(CHECK[s?.status ?? "file"])}, {formatDay(s?.on ?? r.source.checkedOn, locale)}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
