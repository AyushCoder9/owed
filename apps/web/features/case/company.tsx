"use client";
import { CASE_TYPES, type CaseType } from "@owed/core";
import { COMPANIES, POLICIES, ruleById } from "@owed/rules";
import Link from "next/link";
import { useState } from "react";
import { api, errorText } from "../../lib/client/api";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Button } from "../../ui/parts";

type About = {
  policies: { id: string }[];
  rules: { id: string }[];
  regulators: { id: string; label: string }[];
  results: { type: CaseType; people: number; paid: number; days: number }[];
};
/** What we know about one company: rules that bind it, its own promises, who it answers to, and shared results. */
export function CompanyLookup() {
  const { t, lang } = useLang();
  const [name, setName] = useState("");
  const [about, setAbout] = useState<(About & { name: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const known = about && (about.rules.length > 0 || about.policies.length > 0 || about.results.length > 0);
  return (
    <section className="stack" data-testid="company">
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          try {
            setAbout({
              ...(await api<About>(`company?${new URLSearchParams({ name: name.trim() })}`)),
              name: name.trim(),
            });
          } catch (x) {
            setError(errorText(x));
          }
        }}
      >
        <label className="wide h3" htmlFor="company-name">
          {t(tx("Look up a company", "कंपनी खोजें"))}
        </label>
        <div className="row">
          <input
            id="company-name"
            className="input"
            style={{ width: "18rem" }}
            list="companies"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <datalist id="companies">
            {COMPANIES.map((c) => (
              <option key={c.name} value={c.name} />
            ))}
          </datalist>
          <Button type="submit" kind="solid" isDisabled={name.trim().length < 2}>
            {t(tx("Look it up", "देखें"))}
          </Button>
        </div>
      </form>
      {error && (
        <p className="note bad" role="alert">
          <Icon name="cross" />
          {error}
        </p>
      )}
      <div aria-live="polite">
        {about && !known && (
          <p>
            {lang === "hi"
              ? `${about.name} के बारे में हमारे पास कुछ नहीं है। फिर भी मामला शुरू कर सकते हैं।`
              : `We hold nothing on ${about.name} yet. You can still start a case.`}
          </p>
        )}
        {about && known && (
          <div className="stack">
            {about.regulators.length > 0 && (
              <p>
                <b>{t(tx("It answers to", "यह किसके प्रति जवाबदेह है"))}</b>{" "}
                {about.regulators.map((r, i) => (
                  <span key={r.id}>
                    {i > 0 && ", "}
                    <a href={r.label} target="_blank" rel="noreferrer">
                      {r.id}
                    </a>
                  </span>
                ))}
              </p>
            )}
            {about.rules.length > 0 && (
              <div>
                <b>{t(tx("Rules that can apply", "जो नियम लागू हो सकते हैं"))}</b>
                <ul className="links">
                  {about.rules.map((r) => {
                    const rule = ruleById(r.id);
                    return (
                      rule && (
                        <li key={r.id}>
                          <Link href={`/rules#${r.id}`}>
                            {t(rule.title)}, {rule.source.reference || t(CASE_TYPES[rule.types[0]!])}
                          </Link>
                        </li>
                      )
                    );
                  })}
                </ul>
              </div>
            )}
            {about.policies.map((p) => {
              const policy = POLICIES.find((x) => x.id === p.id);
              return (
                policy && (
                  <div key={p.id}>
                    <b>{policy.clause}</b>
                    <blockquote lang="en">{policy.quote}</blockquote>
                  </div>
                )
              );
            })}
            {about.results.length > 0 ? (
              <ul className="links">
                {about.results.map((r) => (
                  <li key={r.type}>
                    {t(CASE_TYPES[r.type])}:{" "}
                    {lang === "hi"
                      ? `${r.people} में से ${r.paid} को भुगतान, आम तौर पर ${r.days} दिन`
                      : `paid ${r.paid} of ${r.people} people, usually in ${r.days} days`}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small soft">
                {t(
                  tx(
                    "Fewer than 20 people have shared a result, so we show none.",
                    "20 से कम लोगों ने नतीजा साझा किया है, इसलिए नहीं दिखाते।",
                  ),
                )}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
