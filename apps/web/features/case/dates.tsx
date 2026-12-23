"use client";
import { canDo, daysBetween, formatDay, nextStep, toIcs } from "@owed/core";
import { regulatorFor } from "@owed/rules";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Button, CopyButton } from "../../ui/parts";
import { SettleButton } from "./reply";
import { useCase } from "./store";

const KIND = {
  claim: tx("You sent the claim", "आपने दावा भेजा"),
  reminder: tx("You sent a reminder", "आपने याद दिलाया"),
  regulator: tx("You went to the regulator", "आप नियामक के पास गए"),
};

export function DatesTab() {
  const { case: c, act, today, jump, onTried } = useCase();
  const { t, lang } = useLang();
  const locale = lang === "hi" ? "hi-IN" : "en-GB";
  const ask = c.asks.at(-1);
  const next = nextStep(c, today);
  const company = String(c.facts.company?.value ?? "");
  const regulator = c.type ? regulatorFor(c.type, c.decision?.results.find((r) => r.result === "yes")?.ruleId) : null;
  if (!ask)
    return (
      <p>
        {t(
          tx(
            "Dates start when you send the claim. We then count the days the rule gives them.",
            "दावा भेजने पर तारीख़ें शुरू होती हैं। फिर हम नियम के दिन गिनते हैं।",
          ),
        )}
      </p>
    );
  const left = daysBetween(today, ask.due);
  const reminder = `Dear ${company || "team"},\n\nI wrote to you on ${formatDay(ask.on)} and asked for an answer by ${formatDay(ask.due)}. I have not had one. Please pay, or tell me in writing why not, within 7 days.\n\nIf I do not hear from you I will take this to ${regulator?.name ?? "the body that oversees you"}.`;
  const save = () => {
    const url = URL.createObjectURL(
      new Blob(
        [
          toIcs(
            [
              {
                id: c.id,
                on: ask.due,
                title: `${company || "Owed"}: answer due`,
                note: "Open the case to see your next step.",
              },
            ],
            new Date().toISOString(),
          ),
        ],
        { type: "text/calendar" },
      ),
    );
    const a = Object.assign(document.createElement("a"), { href: url, download: "owed.ics" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onTried?.(12);
  };

  return (
    <div className="dates">
      <div className="stack">
        <h3 className="wide h3">
          {c.state === "settled"
            ? t(tx("Done", "पूरा हुआ"))
            : left >= 0
              ? lang === "hi"
                ? `${left} दिन बाकी`
                : `${left} ${left === 1 ? "day" : "days"} left for them to answer`
              : lang === "hi"
                ? `${-left} दिन की देरी`
                : `They are ${-left} ${left === -1 ? "day" : "days"} late`}
        </h3>
        <ol className="moments">
          {c.asks.map((a) => (
            <li key={a.on + a.kind} className="moment">
              <span className="dot">
                <Icon name={a.kind === "regulator" ? "flag" : "letter"} size={16} />
              </span>
              <div>
                <p className="soft small">{formatDay(a.on, locale)}</p>
                <p style={{ fontWeight: 600 }}>{t(KIND[a.kind])}</p>
                <p className="small">
                  {t(tx("Answer due", "जवाब की तारीख़"))} {formatDay(a.due, locale)}
                </p>
              </div>
            </li>
          ))}
          <li className="moment now">
            <span className="dot">
              <Icon name="clock" size={16} />
            </span>
            <div>
              <p className="soft small">{t(tx("Today", "आज"))}</p>
              <p style={{ fontWeight: 600 }} className="num" data-testid="today">
                {formatDay(today, locale)}
              </p>
            </div>
          </li>
        </ol>
        {jump && c.state !== "settled" && (
          <Button
            kind="solid"
            icon="clock"
            onPress={() => {
              jump(14);
              onTried?.(12);
            }}
          >
            {t(tx("Jump forward 14 days", "14 दिन आगे बढ़ें"))}
          </Button>
        )}
      </div>
      <aside className="stack">
        {next.step === "wait" && (
          <>
            <h3 className="wide h3">{t(tx("Nothing to do now", "अभी कुछ नहीं करना"))}</h3>
            <p>{t(tx("We'll tell you when their time is up.", "उनका समय ख़त्म होने पर हम बताएँगे।"))}</p>
          </>
        )}
        {next.step === "remind" && (
          <>
            <h3 className="wide h3">{t(tx("Time to remind them", "याद दिलाने का समय"))}</h3>
            <div className="their-words" lang="en">
              {reminder}
            </div>
            <div className="row">
              <CopyButton text={reminder}>{t(tx("Copy the reminder", "रिमाइंडर कॉपी करें"))}</CopyButton>
              <Button kind="go" onPress={() => void act({ type: "reminded", text: reminder })}>
                {t(tx("I have sent it", "मैंने भेज दिया"))}
              </Button>
            </div>
          </>
        )}
        {next.step === "chase-regulator" && (
          <>
            <h3 className="wide h3">{t(tx("Ask the regulator for an update", "नियामक से जानकारी माँगें"))}</h3>
            <p>{t(tx("Use the complaint number they gave you.", "उनकी दी शिकायत संख्या का उपयोग करें।"))}</p>
          </>
        )}
        {(next.step === "escalate" || next.step === "check-reply") && canDo(c, "escalate") && regulator && (
          <>
            <h3 className="wide h3">{t(tx("Take it further", "आगे ले जाएँ"))}</h3>
            <p>
              <a href={regulator.url} target="_blank" rel="noreferrer">
                {regulator.name}
              </a>
              . {lang === "en" && `Use it ${regulator.when}.`}
            </p>
            <Button kind="go" icon="flag" onPress={() => void act({ type: "escalate" })}>
              {t(tx("I have complained there", "मैंने वहाँ शिकायत की"))}
            </Button>
          </>
        )}
        <div className="row">
          <Button icon="calendar" onPress={save}>
            {t(tx("Add to my calendar", "मेरे कैलेंडर में जोड़ें"))}
          </Button>
          <SettleButton />
        </div>
      </aside>
    </div>
  );
}
