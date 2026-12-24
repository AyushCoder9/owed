"use client";
import { explain, quoteFor, showValue } from "@owed/ai";
import { CASE_TYPES, type CaseType, decidingFacts, type FactKey, factDef, formatDay } from "@owed/core";
import { RULES, ruleById } from "@owed/rules";
import { useEffect, useState } from "react";
import { tx, useLang } from "../../lib/i18n";
import { Icon, TYPE_ICON } from "../../ui/icons";
import { Button, Choices } from "../../ui/parts";
import { FactInput } from "./fact-input";
import { PageView, usePages } from "./page-view";
import { Paper } from "./paper";
import { useCase } from "./store";
import { WhatIf } from "./what-if";

export function AnswerTab({ scanning }: { scanning: boolean }) {
  const { case: c, act, onTried, error, mode, addMore, backedUp } = useCase();
  const { t, lang } = useLang();
  const [active, setActive] = useState<FactKey | null>(null);
  const [editing, setEditing] = useState<FactKey | null>(null);
  const [docId, setDocId] = useState<string | null>(null);
  const d = c.decision;
  const docs = c.docs.filter((x) => x.text.trim());
  const span = active ? c.facts[active]?.span?.docId : null;
  const doc = docs.find((x) => x.id === (span ?? docId)) ?? docs[0];
  const [plain, setPlain] = useState(false);
  const pages = usePages(
    doc && (doc.kind === "image" || doc.kind === "pdf") ? doc.id : undefined,
    mode === "app",
    backedUp,
  );
  const deciding = decidingFacts(c);
  const keys = [
    ...new Set<FactKey>([
      ...(["company", "flight.number", "payment.amount"] as const).filter((k) => c.facts[k]),
      ...deciding,
    ]),
  ];
  const shown =
    d?.verdict === "owed"
      ? d.results.filter((r) => r.result === "yes" && !r.coveredBy)
      : // Otherwise explain only the rule that came closest to an answer.
        (d?.results ?? [])
          .filter((r) => d?.verdict !== "need-info" || r.result === "unknown")
          .sort(
            (a, b) =>
              explain(a.proof, "en").filter((l) => l.result === "unknown").length -
              explain(b.proof, "en").filter((l) => l.result === "unknown").length,
          )
          .slice(0, 1);
  const unchecked = keys.filter((k) => c.facts[k]?.span && !c.facts[k]?.confirmed);

  useEffect(() => {
    if (active) onTried?.(3);
  }, [active, onTried]);
  const save = (key: FactKey, value: Parameters<typeof FactInput>[0]["initial"]) => {
    void act({ type: "set-fact", key, value: value ?? null });
    setEditing(null);
    onTried?.(3);
  };

  return (
    <div className="answer">
      {doc && (
        <div className="stack answer-doc">
          {docs.length > 1 && (
            <Choices
              label={t(tx("Documents", "दस्तावेज़"))}
              value={doc.id}
              onChange={(id) => {
                setActive(null);
                setDocId(id);
              }}
              options={docs.map((x) => ({ id: x.id, label: x.name }))}
            />
          )}
          {pages.length > 0 && !plain ? (
            <PageView doc={doc} pages={pages} facts={c.facts} active={active} onPick={setActive} />
          ) : (
            <Paper doc={doc} facts={c.facts} active={active} onPick={setActive} scanning={scanning} />
          )}
          <div className="row">
            {pages.length > 0 && (
              <Button size="small" onPress={() => setPlain(!plain)}>
                {plain ? t(tx("Show the page", "पन्ना दिखाएँ")) : t(tx("Show the text", "टेक्स्ट दिखाएँ"))}
              </Button>
            )}
            {addMore}
          </div>
        </div>
      )}

      <div className="stack" style={{ "--gap": "1.75rem" } as React.CSSProperties}>
        {!doc && addMore}
        {!c.type && (
          <section className="stack">
            <h3 className="wide h3">{t(tx("What is this about?", "यह किस बारे में है?"))}</h3>
            <Choices
              label={t(tx("Kind of case", "मामले का प्रकार"))}
              onChange={(k) => void act({ type: "set-type", caseType: k as CaseType })}
              options={(Object.keys(CASE_TYPES) as CaseType[]).map((k) => ({
                id: k,
                label: (
                  <>
                    <Icon name={TYPE_ICON[k]} size={18} />
                    {t(CASE_TYPES[k])}
                  </>
                ),
              }))}
            />
          </section>
        )}

        {d?.ask && (
          <section className="ask stack" key={d.ask} data-testid="question">
            <h3 className="wide h3">{t(factDef(d.ask).ask)}</h3>
            {factDef(d.ask).help && <p className="small">{t(factDef(d.ask).help!)}</p>}
            <FactInput key={d.ask} factKey={d.ask} onAnswer={(v) => save(d.ask!, v)} />
          </section>
        )}
        {d && !d.ask && d.stuckOn.length > 0 && d.verdict === "need-info" && (
          <p className="note">
            <Icon name="question" />
            {t(tx("We can't decide without this: ", "इसके बिना हम तय नहीं कर सकते: "))}
            {d.stuckOn.map((k) => t(factDef(k).label)).join(", ")}.{" "}
            {t(tx("Change it below once you know.", "पता चलने पर नीचे बदलें।"))}
          </p>
        )}
        {d?.verdict === "no-rule" && (
          <section className="stack">
            <h3 className="wide h3">
              {t(tx("We don't have a checked law for this", "इसके लिए हमारे पास जाँचा हुआ क़ानून नहीं है"))}
            </h3>
            <p>
              {t(
                tx(
                  "You may still be owed something if the company promised it in writing. Do you have their words?",
                  "अगर कंपनी ने लिखित वादा किया था तो भी आपका कुछ बन सकता है। क्या उनके शब्द आपके पास हैं?",
                ),
              )}
            </p>
            <FactInput factKey="promise.exists" allowUnknown={false} onAnswer={(v) => save("promise.exists", v)} />
          </section>
        )}

        {keys.length > 0 && (
          <section>
            <h3 className="wide h3">{t(tx("The facts we used", "जिन तथ्यों का उपयोग हुआ"))}</h3>
            <ul className="facts">
              {keys.map((k, i) => {
                const f = c.facts[k]!;
                return (
                  <li
                    key={k}
                    data-active={active === k}
                    style={{ animationDelay: scanning ? `${0.9 + i * 0.09}s` : undefined }}
                    className={scanning ? "settle" : undefined}
                    onPointerEnter={() => f.span && setActive(k)}
                  >
                    <span className="soft">{t(factDef(k).label)}</span>
                    {editing === k ? (
                      <div className="fact-edit">
                        <FactInput factKey={k} initial={f.value} onAnswer={(v) => save(k, v)} />
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="fact-value num"
                          onClick={() => setEditing(k)}
                          aria-label={`${t(tx("Change", "बदलें"))} ${t(factDef(k).label)}`}
                        >
                          {showValue(k, f.value, lang)}
                        </button>
                        <span className="fact-from small">
                          {f.span ? (
                            <button
                              type="button"
                              className="link"
                              onClick={() => setActive(k)}
                              onFocus={() => setActive(k)}
                            >
                              {t(tx("In your document", "आपके दस्तावेज़ में"))}
                            </button>
                          ) : (
                            <span className="soft">{t(tx("You told us", "आपने बताया"))}</span>
                          )}
                        </span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
            {unchecked.length > 0 && (
              <Button
                size="small"
                icon="check"
                className="confirm"
                onPress={() => {
                  void act(...unchecked.map((key) => ({ type: "confirm-fact" as const, key })));
                  onTried?.(3);
                }}
              >
                {t(tx("These are right", "ये सही हैं"))}
              </Button>
            )}
          </section>
        )}
        {error && (
          <p className="note bad" role="alert">
            <Icon name="cross" />
            {error}
          </p>
        )}
      </div>

      {shown.length > 0 && d?.verdict !== "no-rule" && (
        <section className="rules-used">
          <h3 className="wide h3">
            {d?.verdict === "owed"
              ? t(tx("Why you are owed it", "आपका हक़ क्यों बनता है"))
              : d?.verdict === "not-owed"
                ? t(tx("Why nothing is owed", "कुछ क्यों नहीं बनता"))
                : t(tx("The rule we are checking", "जिस नियम की जाँच हो रही है"))}
          </h3>
          {shown.map((r) => {
            const rule = ruleById(r.ruleId)!;
            const quote = quoteFor(rule, c);
            return (
              <article key={r.ruleId} className="rule">
                <div className="stack" style={{ "--gap": ".6rem" } as React.CSSProperties}>
                  <h4 className="wide" style={{ fontSize: "1.15rem" }}>
                    {t(rule.title)}
                  </h4>
                  {quote && <blockquote>{quote}</blockquote>}
                  <p className="small soft">
                    {rule.source.url ? (
                      <a href={rule.source.url} target="_blank" rel="noreferrer">
                        {rule.source.reference}
                      </a>
                    ) : (
                      rule.source.reference
                    )}
                    {rule.source.url && (
                      <>
                        {" "}
                        · {t(tx("Checked", "जाँचा"))}{" "}
                        {formatDay(rule.source.checkedOn, lang === "hi" ? "hi-IN" : "en-GB")}
                      </>
                    )}
                  </p>
                </div>
                <div className="stack" style={{ "--gap": ".75rem" } as React.CSSProperties}>
                  <ul className="checks">
                    {explain(r.proof, lang).map((line) => (
                      <li key={line.id} className={line.result}>
                        <Icon
                          name={line.result === "yes" ? "check" : line.result === "no" ? "cross" : "question"}
                          size={18}
                        />
                        <span>
                          {line.text}
                          {line.measured && <b className="num"> ({line.measured})</b>}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {r.amount && (
                    <ul className="steps num">
                      {r.amount.steps.map((s) => (
                        <li key={s.text.en}>{s.text[lang]}</li>
                      ))}
                    </ul>
                  )}
                  {rule.notes?.map((n) => (
                    <p key={n.en} className="small soft">
                      {t(n)}
                    </p>
                  ))}
                </div>
              </article>
            );
          })}
          <p className="small soft">
            {t(tx("This is information, not legal advice.", "यह जानकारी है, क़ानूनी सलाह नहीं।"))}
          </p>
        </section>
      )}
      {d && (d.verdict === "owed" || d.verdict === "not-owed") && deciding.length > 0 && (
        <div className="rules-used">
          <WhatIf />
        </div>
      )}
    </div>
  );
}
export const RULE_COUNT = RULES.filter((r) => r.source.copy).length;
