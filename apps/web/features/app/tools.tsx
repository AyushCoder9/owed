"use client";
import { CASE_TYPES, type CaseType } from "@owed/core";
import { useEffect, useState } from "react";
import { FileTrigger } from "react-aria-components";
import { api, errorText, localDay } from "../../lib/client/api";
import { readFile } from "../../lib/client/read-file";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Button } from "../../ui/parts";
import { CompanyLookup } from "../case/company";
import { type Outcome, OutcomeTable } from "../case/outcomes";
import { Subscriptions } from "../case/subscriptions";

export function SubscriptionsScreen() {
  const { t } = useLang();
  const [text, setText] = useState("");
  const [shown, setShown] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const read = async (f: File) => {
    setBusy(true);
    setError(false);
    try {
      const r = await readFile(
        f,
        () => {},
        async () => "",
      );
      setText(r.text);
      setShown(r.text);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stack" style={{ "--gap": "2rem" } as React.CSSProperties}>
      <div className="stack">
        <h1 className="wide h1">{t(tx("What are you still paying for?", "आप अब भी किसका भुगतान कर रहे हैं?"))}</h1>
        <p className="lead">
          {t(
            tx(
              "Add a bank or card statement. We find what repeats and write the cancellation.",
              "बैंक या कार्ड स्टेटमेंट जोड़ें। हम दोहराए भुगतान ढूँढकर रद्द करने का संदेश लिखते हैं।",
            ),
          )}
        </p>
      </div>
      <p className="note">
        <Icon name="lock" />
        {t(
          tx(
            "The statement is read in this browser and never sent anywhere.",
            "स्टेटमेंट इसी ब्राउज़र में पढ़ा जाता है, कहीं नहीं भेजा जाता।",
          ),
        )}
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          setShown(text);
        }}
      >
        <FileTrigger
          acceptedFileTypes={["application/pdf", "text/plain", "text/csv", ".csv", "image/*"]}
          onSelect={(l) => {
            const f = l?.[0];
            if (f) void read(f);
          }}
        >
          <Button kind="solid" icon="doc" isDisabled={busy}>
            {busy ? t(tx("Reading it", "पढ़ा जा रहा है")) : t(tx("Choose a statement", "स्टेटमेंट चुनें"))}
          </Button>
        </FileTrigger>
        <label className="label" htmlFor="statement">
          {t(tx("Or paste the lines", "या पंक्तियाँ चिपकाएँ"))}
        </label>
        <textarea
          id="statement"
          className="input code"
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="14 Nov 2026  Streaming Co  499.00"
        />
        <Button type="submit" isDisabled={!text.trim()}>
          {t(tx("Find subscriptions", "सब्सक्रिप्शन ढूँढें"))}
        </Button>
      </form>
      {error && (
        <p className="note bad" role="alert">
          <Icon name="cross" />
          {t(tx("We couldn't read that statement. Paste its lines instead.", "स्टेटमेंट नहीं पढ़ा गया। उसकी पंक्तियाँ चिपकाएँ।"))}
        </p>
      )}
      {shown && <Subscriptions text={shown} today={localDay()} />}
    </div>
  );
}

export function OutcomesScreen() {
  const { t } = useLang();
  const [rows, setRows] = useState<Outcome[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void api<{ outcomes: (Omit<Outcome, "label"> & { type: CaseType })[] }>("outcomes")
      .then((r) => setRows(r.outcomes.map((o) => ({ ...o, label: t(CASE_TYPES[o.type]) }))))
      .catch((e) => setError(errorText(e)));
  }, [t]);
  if (error)
    return (
      <p className="note bad" role="alert">
        <Icon name="cross" />
        {error}
      </p>
    );
  if (!rows) return <div className="skeleton" role="status" />;
  return (
    <div className="stack" style={{ "--gap": "2rem" } as React.CSSProperties}>
      {rows.length === 0 && (
        <>
          <h1 className="wide h1">{t(tx("No results to show yet", "अभी कोई नतीजा नहीं"))}</h1>
          <p className="lead">
            {t(
              tx(
                "As people share results, you'll see which companies pay and how fast. Turn sharing on in Settings.",
                "लोग नतीजे साझा करेंगे तो दिखेगा कौन कितनी जल्दी भुगतान करता है। सेटिंग्स में साझा करना चालू करें।",
              ),
            )}
          </p>
        </>
      )}
      <CompanyLookup />
      <OutcomeTable rows={rows} />
    </div>
  );
}
