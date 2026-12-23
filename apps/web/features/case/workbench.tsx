"use client";
import { CASE_TYPES, formatMoney, whoseTurn } from "@owed/core";
import { useEffect, useState } from "react";
import { Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import { tx, useLang } from "../../lib/i18n";
import { Amount } from "../../ui/amount";
import { Icon, type IconName, TYPE_ICON } from "../../ui/icons";
import { TurnSign } from "../../ui/parts";
import { AnswerTab } from "./answer";
import { DatesTab } from "./dates";
import { EvidenceTab } from "./evidence";
import { LetterTab } from "./letter";
import { PracticeTab } from "./practice";
import { ReplyTab } from "./reply";
import { useCase } from "./store";

const TABS: { id: string; label: ReturnType<typeof tx>; icon: IconName }[] = [
  { id: "answer", label: tx("Answer", "उत्तर"), icon: "scan" },
  { id: "proof", label: tx("Proof", "प्रमाण"), icon: "shield" },
  { id: "practise", label: tx("Practise", "अभ्यास"), icon: "speech" },
  { id: "letter", label: tx("Letter", "पत्र"), icon: "letter" },
  { id: "dates", label: tx("Dates", "तारीख़ें"), icon: "calendar" },
  { id: "reply", label: tx("Reply", "जवाब"), icon: "quote" },
];

export function Workbench({ scanning = false }: { scanning?: boolean }) {
  const { case: c, today, onTried } = useCase();
  const { t, lang } = useLang();
  const [tab, setTab] = useState("answer");
  const d = c.decision;
  const total = c.settled?.amount ?? d?.total[0];
  const more = d?.upTo[0];
  const turn = whoseTurn(c, today);
  const owed = d?.verdict === "owed";
  // biome-ignore lint/correctness/useExhaustiveDependencies: a different case starts on its answer.
  useEffect(() => setTab("answer"), [c.id]);
  useEffect(() => {
    if (tab === "proof") onTried?.(6);
    if (turn === "theirs") onTried?.(11);
  }, [tab, turn, onTried]);

  return (
    <div className="bench" data-testid="bench">
      <header className={`bench-head ${c.settled ? "settled" : owed ? "owed" : ""}`}>
        <div className="stack" style={{ "--gap": ".35rem" } as React.CSSProperties}>
          <p className="row" style={{ "--gap": ".5rem" } as React.CSSProperties}>
            {c.type && <Icon name={TYPE_ICON[c.type]} />}
            <b>{String(c.facts.company?.value ?? (c.type ? t(CASE_TYPES[c.type]) : t(tx("New case", "नया मामला"))))}</b>
          </p>
          <h2 className="wide bench-title" aria-live="polite" data-testid="verdict">
            {c.settled
              ? t(tx("Back with you:", "आपके पास वापस:"))
              : owed
                ? t(tx("You are owed", "आपका बनता है"))
                : d?.verdict === "not-owed"
                  ? t(tx("Nothing is owed here", "यहाँ कुछ नहीं बनता"))
                  : d?.verdict === "no-rule"
                    ? t(tx("No checked rule yet", "अभी जाँचा हुआ नियम नहीं"))
                    : c.docs.length || c.type
                      ? t(tx("We need one more thing", "एक और बात चाहिए"))
                      : t(tx("What do they owe you?", "उन पर आपका क्या बनता है?"))}
            {total && (owed || c.settled) && (
              <>
                {" "}
                <Amount value={total} />
              </>
            )}
          </h2>
          {owed &&
            !c.settled &&
            (total && more && more.minor > total.minor ? (
              <p>
                {lang === "hi" ? `नियम के अनुसार ${formatMoney(more)} तक` : `The rule allows up to ${formatMoney(more)}`}
              </p>
            ) : !total ? (
              <p>{t(tx("They have to put it right, free of charge.", "उन्हें इसे मुफ़्त ठीक करना होगा।"))}</p>
            ) : null)}
        </div>
        <TurnSign turn={turn} />
      </header>
      <Tabs className="tabs bench-body" selectedKey={tab} onSelectionChange={(k) => setTab(String(k))}>
        <TabList className="tablist" aria-label={t(tx("Case", "मामला"))}>
          {TABS.map((x) => (
            <Tab key={x.id} id={x.id} className="tab">
              <Icon name={x.icon} size={18} />
              {t(x.label)}
            </Tab>
          ))}
        </TabList>
        <TabPanel id="answer" className="tabpanel">
          <AnswerTab scanning={scanning} />
        </TabPanel>
        <TabPanel id="proof" className="tabpanel">
          <EvidenceTab />
        </TabPanel>
        <TabPanel id="practise" className="tabpanel">
          <PracticeTab key={c.id} />
        </TabPanel>
        <TabPanel id="letter" className="tabpanel">
          <LetterTab key={c.id} />
        </TabPanel>
        <TabPanel id="dates" className="tabpanel">
          <DatesTab />
        </TabPanel>
        <TabPanel id="reply" className="tabpanel">
          <ReplyTab />
        </TabPanel>
      </Tabs>
    </div>
  );
}
