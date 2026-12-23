"use client";
import { buildLetter, callScript, checkLetter, letterText, mailLink } from "@owed/ai";
import { canDo, formatDay, type Lang, type Letter } from "@owed/core";
import { RULES, ruleById } from "@owed/rules";
import { useEffect, useMemo, useState } from "react";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Ask, Button, Choices, CopyButton } from "../../ui/parts";
import { useCase } from "./store";

const PROBLEM = {
  "changed-quote": tx("This quote no longer matches the source.", "यह उद्धरण अब स्रोत से मेल नहीं खाता।"),
  "unknown-quote": tx(
    "We can't find these words in your documents or the rule. Remove the quotation marks or the words.",
    "ये शब्द आपके दस्तावेज़ या नियम में नहीं मिले। उद्धरण चिह्न या शब्द हटाएँ।",
  ),
  "wrong-amount": tx(
    "This amount isn't in your facts or the rule. Correct it.",
    "यह राशि आपके तथ्यों या नियम में नहीं है। इसे सुधारें।",
  ),
  threat: tx("Threats weaken a claim. Take this out.", "धमकी से दावा कमज़ोर होता है। इसे हटाएँ।"),
};

export function LetterTab() {
  const { case: c, act, today, mode, userName, improve, onTried } = useCase();
  const { t, lang: ui } = useLang();
  const [lang, setLang] = useState<Lang>((c.letter?.lang as Lang) ?? "en");
  const [how, setHow] = useState<"email" | "form" | "phone">("email");
  const [outbox, setOutbox] = useState(false);
  const [thinking, setThinking] = useState(false);
  const writable = canDo(c, "save-letter");
  const letter = useMemo<Letter | null>(
    () =>
      c.letter?.lang === lang ? c.letter : writable ? buildLetter(c, RULES, { lang, today, name: userName }) : c.letter,
    [c, lang, today, userName, writable],
  );
  const [draft, setDraft] = useState(letter);
  useEffect(() => setDraft(letter), [letter]);
  if (!draft)
    return (
      <p>
        {t(
          tx(
            "There is no letter to write yet. Finish the questions under Answer first.",
            "अभी पत्र नहीं लिखा जा सकता। पहले 'उत्तर' में सवाल पूरे करें।",
          ),
        )}
      </p>
    );

  const problems = checkLetter(draft, c, RULES);
  const sent = c.asks.length > 0;
  const text = letterText(draft);
  const save = () => {
    if (draft !== c.letter && writable) void act({ type: "save-letter", letter: { ...draft, editedAt: today } });
  };
  const edit = (id: string, value: string) => {
    setDraft({ ...draft, blocks: draft.blocks.map((b) => (b.id === id ? { ...b, text: value } : b)) });
    onTried?.(7);
  };
  const send = async (channel: "email" | "form" | "phone") => {
    const actions = [
      { type: "save-letter" as const, letter: draft },
      ...(canDo(c, "approve") ? [{ type: "approve" as const }] : []),
      { type: "sent" as const, channel, text },
    ];
    if (await act(...actions)) {
      onTried?.(9);
      setOutbox(true);
    }
  };

  return (
    <div className="letter-tab">
      <div className="stack">
        <div className="row between">
          <Choices
            label={t(tx("Letter language", "पत्र की भाषा"))}
            value={lang}
            onChange={(k) => {
              setLang(k as Lang);
              onTried?.(7);
            }}
            options={[
              { id: "en", label: "English" },
              { id: "hi", label: "हिन्दी" },
            ]}
          />
          {improve && !sent && (
            <Button
              size="small"
              isDisabled={thinking}
              onPress={async () => {
                setThinking(true);
                const better = await improve("letter", draft.blocks[1]!.text);
                setThinking(false);
                if (better) edit(draft.blocks[1]!.id, better);
              }}
            >
              {thinking ? t(tx("Writing", "लिखा जा रहा है")) : t(tx("Improve the opening", "शुरुआत बेहतर करें"))}
            </Button>
          )}
        </div>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: it only listens for focus leaving the fields inside, to save them. */}
        <div className="letter" lang={lang} onBlur={save}>
          <p className="letter-subject">
            <span className="sr">{t(tx("Subject", "विषय"))}: </span>
            {draft.subject}
          </p>
          {draft.blocks.map((b) => {
            const bad = problems.filter((p) => p.blockId === b.id);
            const rule = b.ruleId ? ruleById(b.ruleId) : null;
            return (
              <div key={b.id} data-bad={bad.length > 0 || undefined}>
                {b.kind === "quote" ? (
                  <Ask
                    title={t(tx("Where these words come from", "ये शब्द कहाँ से हैं"))}
                    trigger={
                      <Button className="quote-chip" onPress={() => onTried?.(7)}>
                        <Icon name="quote" size={18} />
                        <span>{b.text}</span>
                      </Button>
                    }
                  >
                    {() => (
                      <>
                        <blockquote>{b.text}</blockquote>
                        <p>
                          {rule?.source.publisher}. {rule?.source.reference}.
                        </p>
                        {rule?.source.url && (
                          <p>
                            <a href={rule.source.url} target="_blank" rel="noreferrer">
                              {t(tx("Open the official text", "आधिकारिक पाठ खोलें"))}
                            </a>
                          </p>
                        )}
                        <p className="small soft">
                          {t(
                            tx(
                              "Quotes can't be edited, so they always match the source.",
                              "उद्धरण बदले नहीं जा सकते, इसलिए वे हमेशा स्रोत से मेल खाते हैं।",
                            ),
                          )}
                        </p>
                      </>
                    )}
                  </Ask>
                ) : (
                  <textarea
                    value={b.text}
                    readOnly={sent}
                    onChange={(e) => edit(b.id, e.target.value)}
                    aria-label={t(tx("Paragraph", "अनुच्छेद"))}
                    rows={Math.max(1, b.text.split("\n").length)}
                  />
                )}
                {bad.map((p) => (
                  <p key={p.kind + p.detail} className="note bad" role="alert">
                    <Icon name="cross" size={18} />
                    {t(PROBLEM[p.kind])}
                  </p>
                ))}
              </div>
            );
          })}
        </div>
      </div>

      <aside className="stack">
        {sent ? (
          <>
            <h3 className="wide h3">{t(tx("Sent", "भेजा गया"))}</h3>
            <p>
              {formatDay(c.asks[0]!.on, ui === "hi" ? "hi-IN" : "en-GB")}.{" "}
              {t(tx("The clock is running. See Dates.", "समय शुरू हो गया है। 'तारीख़ें' देखें।"))}
            </p>
          </>
        ) : (
          <>
            <h3 className="wide h3">{t(tx("Send it yourself", "खुद भेजें"))}</h3>
            <Choices
              label={t(tx("How to send", "कैसे भेजें"))}
              value={how}
              onChange={(k) => setHow(k as typeof how)}
              options={[
                {
                  id: "email",
                  label: (
                    <>
                      <Icon name="letter" size={18} />
                      {t(tx("Email", "ईमेल"))}
                    </>
                  ),
                },
                {
                  id: "form",
                  label: (
                    <>
                      <Icon name="doc" size={18} />
                      {t(tx("Their form", "उनका फ़ॉर्म"))}
                    </>
                  ),
                },
                {
                  id: "phone",
                  label: (
                    <>
                      <Icon name="phone" size={18} />
                      {t(tx("Phone", "फ़ोन"))}
                    </>
                  ),
                },
              ]}
            />
            {how === "phone" && (
              <ol className="script">
                {callScript(c, RULES, ui).map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ol>
            )}
            {how === "form" && (
              <p className="small">
                {t(
                  tx(
                    "Copy the letter and paste it into the company's complaint form. Save the confirmation number.",
                    "पत्र कॉपी करके कंपनी के शिकायत फ़ॉर्म में चिपकाएँ। पुष्टि संख्या सँभालें।",
                  ),
                )}
              </p>
            )}
            {how === "email" && (
              <p className="small">
                {mode === "demo"
                  ? t(
                      tx(
                        "In the app this opens your own mail app. Here it goes to a pretend mailbox.",
                        "ऐप में यह आपका मेल ऐप खोलता है। यहाँ यह नक़ली मेलबॉक्स में जाता है।",
                      ),
                    )
                  : t(
                      tx(
                        "This opens your own mail app with the letter ready. You press send.",
                        "यह आपका मेल ऐप पत्र के साथ खोलता है। भेजना आप दबाते हैं।",
                      ),
                    )}
              </p>
            )}
            {how !== "phone" && <CopyButton text={text}>{t(tx("Copy the letter", "पत्र कॉपी करें"))}</CopyButton>}
            {how === "email" && mode === "app" && problems.length === 0 && (
              <a className="btn" href={mailLink(draft)}>
                <Icon name="letter" />
                {t(tx("Open in my mail app", "मेरे मेल ऐप में खोलें"))}
              </a>
            )}
            <p className="note">
              <Icon name="flag" />
              {t(
                tx(
                  "Only send what is true. You can check every fact under Answer.",
                  "केवल सच भेजें। हर तथ्य 'उत्तर' में जाँच सकते हैं।",
                ),
              )}
            </p>
            <Button
              kind="go"
              isDisabled={problems.length > 0 || !(canDo(c, "approve") || canDo(c, "sent"))}
              onPress={() => void send(how)}
              data-testid="send"
            >
              {mode === "demo" ? t(tx("Send", "भेजें")) : t(tx("I have sent it", "मैंने भेज दिया"))}
              <Icon name="arrow" />
            </Button>
          </>
        )}
        {outbox && mode === "demo" && (
          <div className="mailbox">
            <p className="code">outbox@example.test</p>
            <p>
              <b>{draft.subject}</b>
            </p>
            <p className="small soft">{text.slice(0, 110)}…</p>
          </div>
        )}
      </aside>
    </div>
  );
}
