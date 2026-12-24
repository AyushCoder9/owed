"use client";
import { type Action, addDays, apply, type Case, type CaseType, NotAllowed, readFacts } from "@owed/core";
import { RULES } from "@owed/rules";
import { COURIER_RECEIPT, docFrom, openSample, SAMPLES, type Sample } from "@owed/samples";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Button, Choices } from "../../ui/parts";
import { CaseProvider, type CaseStore } from "../case/store";
import { Workbench } from "../case/workbench";
import { HeroBelt } from "../site/hero-belt";

const More = dynamic(() => import("./more"));

export const FEATURES = [
  tx("Add a document", "दस्तावेज़ जोड़ें"),
  tx("Read it on your device", "अपने डिवाइस पर पढ़ें"),
  tx("Check a fact against its source", "तथ्य को स्रोत से मिलाएँ"),
  tx("See if you're owed", "देखें कि कुछ बनता है"),
  tx("Move a what-if", "‘अगर’ बदलें"),
  tx("Fill a gap in the proof", "प्रमाण की कमी भरें"),
  tx("Edit the letter", "पत्र बदलें"),
  tx("Practise", "अभ्यास करें"),
  tx("Send the claim", "दावा भेजें"),
  tx("Check their reply", "उनका जवाब जाँचें"),
  tx("See whose turn it is", "देखें किसकी बारी है"),
  tx("Follow up on time", "समय पर याद दिलाएँ"),
  tx("Chase an invoice", "इनवॉइस का पीछा करें"),
  tx("Find subscriptions", "सब्सक्रिप्शन ढूँढें"),
  tx("See what works", "देखें क्या काम करता है"),
  tx("Export or delete", "निर्यात या हटाएँ"),
];

export function Demo({ children }: { children: React.ReactNode }) {
  const { t, lang } = useLang();
  const [sample, setSample] = useState<Sample>(SAMPLES[0]!);
  const [c, setCase] = useState<Case>(() => openSample(SAMPLES[0]!));
  const [today, setToday] = useState(SAMPLES[0]!.today);
  const [scanning, setScanning] = useState(false);
  const [tried, setTried] = useState<ReadonlySet<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const bench = useRef<HTMLElement>(null);
  const latest = useRef(c);
  const mark = useCallback((n: number) => setTried((x) => (x.has(n) ? x : new Set(x).add(n))), []);

  const act = useCallback(
    async (...actions: Action[]) => {
      try {
        const next = actions.reduce(
          (x, a) => apply(x, a, { today, at: `${today}T12:00:00.000Z`, rules: RULES }),
          latest.current,
        );
        latest.current = next;
        setCase(next);
        setError(null);
        return true;
      } catch (e) {
        setError(
          e instanceof NotAllowed
            ? t(tx("That step isn't open yet. Finish the one before it.", "वह कदम अभी नहीं खुला। पहले वाला पूरा करें।"))
            : t(tx("That value doesn't fit. Check it and try again.", "वह मान ठीक नहीं है। जाँचकर फिर कोशिश करें।")),
        );
        return false;
      }
    },
    [today, t],
  );

  const open = useCallback(
    (id: string, scroll = true) => {
      const s = SAMPLES.find((x) => x.id === id);
      if (!s) return;
      const fresh = openSample(s);
      latest.current = fresh;
      setSample(s);
      setCase(fresh);
      setToday(s.today);
      setError(null);
      setScanning(true);
      for (const n of [1, 2, 4]) mark(n);
      if (id === "invoice") mark(13);
      if (scroll)
        bench.current?.scrollIntoView({
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "start",
        });
    },
    [mark],
  );

  useEffect(() => {
    if (!scanning) return;
    const id = setTimeout(() => setScanning(false), 2400);
    return () => clearTimeout(id);
  }, [scanning]);

  const store = useMemo<CaseStore>(
    () => ({
      case: c,
      today,
      mode: "demo",
      act,
      busy: false,
      error,
      userName: "Asha Rao",
      sampleReply: sample.reply || undefined,
      onTried: mark,
      tray:
        sample.id === "refund"
          ? [
              {
                id: COURIER_RECEIPT.id,
                name: COURIER_RECEIPT.name,
                use: () => act(docFrom(COURIER_RECEIPT, today, "refund")),
              },
            ]
          : [],
      jump: (days) => setToday((d) => addDays(d, days)),
    }),
    [c, today, act, error, sample, mark],
  );

  const readText = async (file: File) => {
    if (!/^text\/|\.(txt|eml|csv)$/i.test(file.type + file.name) || file.size > 200_000) {
      setError(
        t(
          tx(
            "The demo reads text files here. For photos and PDFs, open Owed.",
            "डेमो यहाँ टेक्स्ट फ़ाइल पढ़ता है। फ़ोटो और PDF के लिए Owed खोलें।",
          ),
        ),
      );
      return;
    }
    const text = await file.text();
    const type: CaseType | null = readFacts(text).type;
    const { newCase } = await import("@owed/core");
    const day = new Date().toISOString().slice(0, 10);
    const ctx = { today: day, at: new Date().toISOString(), rules: RULES };
    const fresh = apply(
      newCase(`demo-own-${Date.now()}`, day),
      docFrom({ id: "own", name: file.name, kind: "text", text }, ctx.at, type),
      ctx,
    );
    latest.current = fresh;
    setToday(day);
    setSample({ ...sample, id: "own", reply: "" });
    setCase(fresh);
    setScanning(true);
    mark(1);
    mark(2);
  };

  return (
    <>
      <section className="hero">
        {children}
        <HeroBelt samples={SAMPLES} onPick={open} />
      </section>
      <section
        className="demo"
        id="demo"
        ref={bench}
        aria-label={t(tx("Demo", "डेमो"))}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) e.preventDefault();
        }}
        onDrop={(e) => {
          const f = e.dataTransfer.files[0];
          if (f) {
            e.preventDefault();
            void readText(f);
          }
        }}
      >
        <div className="demo-bar">
          <Choices
            label={t(tx("Sample cases", "नमूना मामले"))}
            value={sample.id}
            onChange={(id) => open(id, false)}
            options={SAMPLES.map((s) => ({ id: s.id, label: t(s.label) }))}
          />
          <div className="row between">
            <p className="small soft">
              {t(
                tx(
                  "Sample data. The companies are invented; the rules are real and checked live in your browser.",
                  "नमूना डेटा। कंपनियाँ काल्पनिक हैं; नियम असली हैं और आपके ब्राउज़र में जाँचे जाते हैं।",
                ),
              )}
            </p>
            <details className="tried">
              <summary>
                <Icon name="check" size={18} />
                <b className="num">
                  {tried.size}/{FEATURES.length}
                </b>{" "}
                {t(tx("tried", "आज़माए"))}
              </summary>
              <div className="tried-list">
                <ol>
                  {FEATURES.map((f, i) => (
                    <li key={f.en} data-done={tried.has(i + 1)}>
                      <Icon name={tried.has(i + 1) ? "check" : "plus"} size={16} />
                      {f[lang]}
                    </li>
                  ))}
                </ol>
                <Button size="small" onPress={() => setTried(new Set())}>
                  {t(tx("Start over", "फिर से शुरू"))}
                </Button>
              </div>
            </details>
          </div>
        </div>
        <CaseProvider store={store}>
          <Workbench scanning={scanning} />
        </CaseProvider>
        <More case={c} onTried={mark} onReset={() => open(sample.id === "own" ? "flight" : sample.id, false)} />
      </section>
    </>
  );
}
