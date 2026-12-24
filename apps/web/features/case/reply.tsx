"use client";
import { answerReply, checkReply, flagFrom, LABELS, type ReplyLabel } from "@owed/ai";
import { addDays, canDo, digitsOf, formatDay, formatMoney, money, parseMoney, type TextModel } from "@owed/core";
import { RULES, regulatorFor } from "@owed/rules";
import { Fragment, useEffect, useMemo, useState } from "react";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Ask, Button, CopyButton } from "../../ui/parts";
import { useCase } from "./store";

export function SettleButton() {
  const { case: c, act } = useCase();
  const { t } = useLang();
  const due = c.decision?.total[0];
  const [text, setText] = useState(due ? String(due.minor / 10 ** digitsOf(due.currency)) : "");
  if (!canDo(c, "settle")) return null;
  const currency = due?.currency ?? "INR";
  const amount = parseMoney(text, currency) ?? money(0, currency);
  return (
    <Ask
      title={t(tx("How much reached you?", "आपको कितना मिला?"))}
      trigger={<Button icon="coin">{t(tx("I got the money", "पैसा मिल गया"))}</Button>}
    >
      {(close) => (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void act({ type: "settle", amount });
            close();
          }}
        >
          <p className="soft">
            {t(tx("Only mark it once you can see it in your account.", "खाते में दिखने पर ही दर्ज करें।"))}
          </p>
          <div className="row">
            <span className="label">{currency}</span>
            <input
              className="input num"
              style={{ width: "10rem" }}
              inputMode="decimal"
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label={t(tx("Amount", "राशि"))}
            />
            <Button type="submit" kind="go" isDisabled={amount.minor <= 0}>
              {t(tx("It's back with me", "मेरे पास वापस आ गया"))}
            </Button>
          </div>
        </form>
      )}
    </Ask>
  );
}

export function ReplyTab() {
  const { case: c, act, today, sampleReply, onTried, readReply } = useCase();
  const { t } = useLang();
  const [text, setText] = useState("");
  const [pick, setPick] = useState(0);
  const last = c.messages.findLast((m) => m.from === "them");
  const [model, setModel] = useState<TextModel>();
  // Fetched only by people who reach this tab. Until then, or offline, the exact rules answer alone.
  useEffect(() => {
    void import("@owed/ai/trained").then((m) => setModel(m.REPLIES)).catch(() => {});
  }, []);
  const own = useMemo(() => (last ? checkReply(last.text, c, RULES, model) : null), [last, c, model]);
  const [second, setSecond] = useState<{ text: string; label: ReplyLabel; quote: string } | null>(null);
  const unsure = Boolean(model && last && own?.overall === "unclear");
  // biome-ignore lint/correctness/useExhaustiveDependencies: one question per message, however often the screen redraws.
  useEffect(() => {
    if (unsure && last && readReply) void readReply(last.text).then((r) => r && setSecond({ ...r, text: last.text }));
  }, [unsure, last?.text]);
  const check = useMemo(() => {
    if (!unsure || !last || second?.text !== last.text) return own;
    const f = flagFrom(last.text, second.label, second.quote, c, RULES);
    return f ? { overall: f.label, flags: [f] } : own;
  }, [own, unsure, last, second, c]);
  const ready = canDo(c, "reply");
  const regulator = c.type ? regulatorFor(c.type, c.decision?.results.find((r) => r.result === "yes")?.ruleId) : null;
  const add = async (reply: string) => {
    if (await act({ type: "reply", id: `r${c.messages.length}`, text: reply })) {
      onTried?.(10);
      setText("");
      setPick(0);
    }
  };

  if (!ready && !last)
    return (
      <p>
        {t(
          tx(
            "Send your claim first. When they answer, bring the reply here and we'll check it.",
            "पहले दावा भेजें। जवाब आने पर उसे यहाँ लाएँ, हम जाँचेंगे।",
          ),
        )}
      </p>
    );
  const flag = check?.flags[pick];
  const answer = check ? answerReply(check, c, RULES, formatDay(addDays(today, 7))) : "";
  let at = 0;

  return (
    <div className="stack" style={{ "--gap": "2rem" } as React.CSSProperties}>
      {last && check && (
        <>
          <div className="reply">
            <div className="stack">
              <h3 className="wide h3">{t(tx("What they said", "उन्होंने क्या कहा"))}</h3>
              <div className="their-words">
                {check.flags.map((f, i) => {
                  const before = last.text.slice(at, f.start);
                  at = f.end;
                  return (
                    <Fragment key={f.start}>
                      {before}
                      <button
                        type="button"
                        className={`flagged ${f.label}`}
                        aria-pressed={pick === i}
                        onClick={() => setPick(i)}
                      >
                        {f.quote}
                      </button>
                    </Fragment>
                  );
                })}
                {last.text.slice(at)}
              </div>
            </div>
            <div className="stack" aria-live="polite" data-testid="reply-flag">
              <h3 className="wide h3">
                {flag ? t(LABELS[flag.label]) : t(tx("Nothing stands out", "कुछ ख़ास नहीं दिखा"))}
              </h3>
              {flag?.guessed && (
                <p className="small soft">
                  {t(
                    tx(
                      "This is our best reading, not an exact match. Check that you agree.",
                      "यह हमारी सबसे अच्छी समझ है, पक्का मेल नहीं। खुद देखकर तय करें।",
                    ),
                  )}
                </p>
              )}
              {flag?.against?.quote ? (
                <>
                  <p>
                    {flag.label === "invented"
                      ? t(tx("This is what we hold instead:", "हमारे पास यह है:"))
                      : t(tx("What the source really says:", "स्रोत असल में यह कहता है:"))}
                  </p>
                  <blockquote>{flag.against.quote}</blockquote>
                  <p className="small soft">
                    {flag.against.url ? (
                      <a href={flag.against.url} target="_blank" rel="noreferrer">
                        {flag.against.from}
                      </a>
                    ) : (
                      flag.against.from
                    )}
                  </p>
                </>
              ) : !flag ? (
                <p className="soft">
                  {t(
                    tx(
                      "We only mark what we can explain. Read it yourself before you decide.",
                      "हम वही चिह्नित करते हैं जो समझा सकें। फ़ैसले से पहले खुद पढ़ें।",
                    ),
                  )}
                </p>
              ) : null}
              {flag && (
                <p className="note">
                  <Icon name="arrow" />
                  {t(flag.say)}
                </p>
              )}
            </div>
          </div>
          <section className="stack">
            <h3 className="wide h3">{t(tx("Your answer, ready to send", "आपका जवाब, भेजने को तैयार"))}</h3>
            <div className="their-words" lang="en">
              {answer}
            </div>
            <div className="row">
              <CopyButton text={answer}>{t(tx("Copy the answer", "जवाब कॉपी करें"))}</CopyButton>
              {canDo(c, "reminded") && c.state !== "sent" && (
                <Button kind="solid" onPress={() => void act({ type: "reminded", text: answer })}>
                  {t(tx("I have sent this", "मैंने यह भेज दिया"))}
                </Button>
              )}
              <SettleButton />
              {canDo(c, "escalate") && regulator && (
                <a className="btn quiet" href={regulator.url} target="_blank" rel="noreferrer">
                  {regulator.name}
                </a>
              )}
            </div>
          </section>
        </>
      )}
      {ready && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) void add(text.trim());
          }}
        >
          <label className="wide h3" htmlFor="reply">
            {last ? t(tx("They wrote again", "उन्होंने फिर लिखा")) : t(tx("Paste their reply", "उनका जवाब चिपकाएँ"))}
          </label>
          <textarea
            id="reply"
            className="input"
            maxLength={20000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="row">
            <Button type="submit" kind="solid" isDisabled={!text.trim()}>
              {t(tx("Check it", "जाँचें"))}
            </Button>
            {sampleReply && !last && (
              <Button onPress={() => void add(sampleReply)}>{t(tx("Use the sample reply", "नमूना जवाब लें"))}</Button>
            )}
          </div>
        </form>
      )}
      {c.settled && (
        <p className="note good">
          <Icon name="check" />
          {formatMoney(c.settled.amount)}
        </p>
      )}
    </div>
  );
}
