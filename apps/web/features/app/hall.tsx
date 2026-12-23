"use client";
import {
  CASE_TYPES,
  type Case,
  formatDay,
  formatMoney,
  type NextStep,
  nextStep,
  type Text,
  type Turn,
  totals,
  whoseTurn,
} from "@owed/core";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, errorText, localDay, type Saved } from "../../lib/client/api";
import { tx, useLang } from "../../lib/i18n";
import { Icon, TYPE_ICON } from "../../ui/icons";
import { TurnSign } from "../../ui/parts";
import { Add } from "./add";

const NEXT: Record<NextStep, Text> = {
  add: tx("Add a document", "दस्तावेज़ जोड़ें"),
  answer: tx("Answer one question", "एक सवाल का जवाब दें"),
  none: tx("Nothing is owed", "कुछ नहीं बनता"),
  write: tx("Read the letter and send it", "पत्र पढ़ें और भेजें"),
  send: tx("Send it", "भेजें"),
  wait: tx("Answer due", "जवाब की तारीख़"),
  "check-reply": tx("Answer their reply", "उनके जवाब का उत्तर दें"),
  remind: tx("They're late. Remind them", "देर हो गई। याद दिलाएँ"),
  escalate: tx("Take it to the regulator", "नियामक के पास जाएँ"),
  "chase-regulator": tx("Ask the regulator for news", "नियामक से पूछें"),
  done: tx("Finished", "पूरा हुआ"),
};
const BELTS: Turn[] = ["yours", "theirs", "back", "done"];

export function Hall() {
  const { t, lang } = useLang();
  const [cases, setCases] = useState<Case[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void api<{ cases: Saved[] }>("cases")
      .then((r) => setCases(r.cases.map((c) => c.case)))
      .catch((e) => setError(errorText(e)));
  }, []);
  if (error)
    return (
      <p className="note bad" role="alert">
        <Icon name="cross" />
        {error}
      </p>
    );
  if (!cases)
    return (
      <div className="skeleton" role="status">
        <span className="sr">{t(tx("Loading", "लोड हो रहा है"))}</span>
      </div>
    );
  if (cases.length === 0) return <Add />;
  const today = localDay();
  const open = totals(
    cases
      .filter((c) => c.decision?.verdict === "owed" && !["settled", "closed"].includes(c.state))
      .flatMap((c) => c.decision?.total ?? []),
  );
  const back = totals(cases.flatMap((c) => (c.settled ? [c.settled.amount] : [])));
  const say = (m: typeof open) => m.map((x) => formatMoney(x)).join(" + ");
  return (
    <div className="stack" style={{ "--gap": "2.25rem" } as React.CSSProperties}>
      <div className="row between hall-top">
        <div>
          <h1 className="wide h1 num">
            {open.length ? (
              <>
                {t(tx("You're owed", "आपका बनता है"))} {say(open)}
              </>
            ) : (
              t(tx("Your cases", "आपके मामले"))
            )}
          </h1>
          {back.length > 0 && (
            <p className="lead num">
              {say(back)} {t(tx("already back with you", "आपके पास लौट चुका"))}
            </p>
          )}
        </div>
        <Link className="btn go" href="/app/new">
          <Icon name="plus" />
          {t(tx("New case", "नया मामला"))}
        </Link>
      </div>
      {BELTS.map((turn) => {
        const here = cases.filter((c) => whoseTurn(c, today) === turn);
        return here.length === 0 ? null : (
          <section key={turn} className="hall-belt">
            <h2>
              <TurnSign turn={turn} />
            </h2>
            <ul>
              {here.map((c) => {
                const { step, on } = nextStep(c, today),
                  sum = c.settled?.amount ?? c.decision?.total[0];
                return (
                  <li key={c.id}>
                    <Link className="tag" href={`/app/case/${c.id}`}>
                      <Icon name={c.type ? TYPE_ICON[c.type] : "question"} size={26} />
                      <span>
                        <b>
                          {String(
                            c.facts.company?.value ?? (c.type ? t(CASE_TYPES[c.type]) : t(tx("New case", "नया मामला"))),
                          )}
                        </b>
                        <span className="small soft">
                          {t(NEXT[step])}
                          {step === "wait" && on ? ` ${formatDay(on, lang === "hi" ? "hi-IN" : "en-GB")}` : ""}
                        </span>
                      </span>
                      {sum && <span className="sum num">{formatMoney(sum)}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
