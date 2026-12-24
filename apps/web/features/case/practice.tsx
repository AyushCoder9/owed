"use client";
import {
  answerPractice,
  ELEMENTS,
  type Feedback,
  findWeaknesses,
  STYLES,
  type StyleId,
  scoreOf,
  startPractice,
  suggestAnswer,
} from "@owed/ai";
import { addDays, canDo, formatDay, type PracticeRun } from "@owed/core";
import { RULES } from "@owed/rules";
import { useEffect, useRef, useState } from "react";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Button } from "../../ui/parts";
import { useCase } from "./store";

export function PracticeTab() {
  const { case: c, act, today, onTried, reword } = useCase();
  const { t, lang } = useLang();
  const [run, setRun] = useState<PracticeRun | null>(c.practice.at(-1)?.done ? null : (c.practice.at(-1) ?? null));
  const [notes, setNotes] = useState<Feedback[]>([]);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const weak = findWeaknesses(c, RULES);
  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll when a turn is added.
  useEffect(() => {
    const el = end.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [run?.turns.length]);
  if (!canDo(c, "practise"))
    return <p>{t(tx("Practice opens once there is a claim to defend.", "दावा बनने पर अभ्यास खुलेगा।"))}</p>;

  const start = (style: StyleId) => {
    setRun(startPractice(c, style, `p${c.practice.length + 1}`));
    setNotes([]);
    setText("");
    onTried?.(8);
  };
  const answer = async () => {
    if (!run || !text.trim()) return;
    const said = text.trim(),
      out = answerPractice(run, said, c);
    setNotes([...notes, out.feedback]);
    setText("");
    const next = out.run.turns.at(-1);
    if (reword && next?.from === "company") {
      setRun({ ...out.run, turns: out.run.turns.slice(0, -1) });
      setTyping(true);
      next.text = (await reword(next.text, said)) ?? next.text;
      setTyping(false);
    }
    setRun(out.run);
    await act({ type: "practise", run: out.run });
  };
  const score = run ? Math.round(scoreOf(run) * 100) : 0;
  let mine = -1;

  return (
    <div className="practice">
      <div className="stack">
        {!run ? (
          <>
            <h3 className="wide h3">{t(tx("Practise before they push back", "उनके टालने से पहले अभ्यास करें"))}</h3>
            <p className="soft">
              {t(
                tx(
                  "Pick who answers. They will try to avoid paying. Three rounds.",
                  "चुनें कौन जवाब देगा। वे भुगतान टालेंगे। तीन दौर।",
                ),
              )}
            </p>
            <ul className="styles">
              {(Object.keys(STYLES) as StyleId[]).map((s) => (
                <li key={s}>
                  <Button onPress={() => start(s)}>
                    <b>{t(STYLES[s].name)}</b>
                    <span className="small">{t(STYLES[s].about)}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <div className="row between">
              <h3 className="wide h3">{t(STYLES[run.style as StyleId].name)}</h3>
              <Button size="small" onPress={() => setRun(null)}>
                {t(tx("Choose another", "दूसरा चुनें"))}
              </Button>
            </div>
            <div className="talk" ref={end}>
              {run.turns.map((turn, i) => {
                if (turn.from === "you") mine++;
                const n = turn.from === "you" ? notes[mine] : null;
                return (
                  // biome-ignore lint/suspicious/noArrayIndexKey: turns are only ever added at the end.
                  <div key={i} className={`turn ${turn.from}`}>
                    <p>{turn.text}</p>
                    {n && (
                      <ul className="marks">
                        {n.untrue && (
                          <li className="no">
                            <Icon name="cross" size={16} />
                            {t(tx("You don't have proof for that amount", "उस राशि का प्रमाण आपके पास नहीं"))}
                          </li>
                        )}
                        {n.hit.map((e) => (
                          <li key={e} className="yes">
                            <Icon name="check" size={16} />
                            {t(ELEMENTS[e])}
                          </li>
                        ))}
                        {n.missed.map((e) => (
                          <li key={e} className="no">
                            <Icon name="cross" size={16} />
                            {t(ELEMENTS[e])}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
              {typing && <p className="soft small">{t(tx("They are typing", "वे लिख रहे हैं"))}</p>}
            </div>
            {run.done ? (
              <div className="row between note" data-testid="practice-score">
                <b>
                  {t(tx("Your score", "आपका स्कोर"))}: {score}%.{" "}
                  {score >= 70
                    ? t(tx("You are ready to send.", "आप भेजने को तैयार हैं।"))
                    : t(tx("Try again and hit the points marked above.", "फिर कोशिश करें और ऊपर के बिंदु जोड़ें।"))}
                </b>
                <Button size="small" onPress={() => start(run.style as StyleId)}>
                  {t(tx("Try again", "फिर से"))}
                </Button>
              </div>
            ) : (
              <form
                className="stack"
                style={{ "--gap": ".6rem" } as React.CSSProperties}
                onSubmit={(e) => {
                  e.preventDefault();
                  void answer();
                }}
              >
                <label className="label" htmlFor="practice-answer">
                  {t(tx("Your answer", "आपका जवाब"))}
                </label>
                <textarea
                  id="practice-answer"
                  className="input"
                  value={text}
                  maxLength={2000}
                  onChange={(e) => setText(e.target.value)}
                />
                <div className="row">
                  <Button type="submit" kind="solid" isDisabled={!text.trim() || typing}>
                    {t(tx("Answer", "जवाब दें"))}
                  </Button>
                  <Button onPress={() => setText(suggestAnswer(run, c, RULES, formatDay(addDays(today, 14)), lang))}>
                    {t(tx("Show a strong answer", "मज़बूत जवाब दिखाएँ"))}
                  </Button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
      <aside className="stack">
        <h3 className="wide h3">{t(tx("Weak points", "कमज़ोर बिंदु"))}</h3>
        {weak.length === 0 && <p>{t(tx("We looked for holes and found none.", "हमने कमियाँ ढूँढीं, कोई नहीं मिली।"))}</p>}
        <ul className="weak">
          {weak.slice(0, 5).map((w) => (
            <li key={w.id} className={w.severity}>
              <p>
                <b>{t(w.text)}</b>
              </p>
              <p className="small">{t(w.fix)}</p>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
