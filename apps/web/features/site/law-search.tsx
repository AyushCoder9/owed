"use client";
import { formatDay } from "@owed/core";
import type { Hit } from "@owed/search";
import { useState } from "react";
import { api, errorText } from "../../lib/client/api";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Button, Choices } from "../../ui/parts";

const WHERE = {
  IN: tx("India", "भारत"),
  EU: tx("European Union", "यूरोपीय संघ"),
  US: tx("United States", "अमेरिका"),
  company: tx("Company terms", "कंपनी की शर्तें"),
};
type Where = keyof typeof WHERE;

/** Finds the paragraph of an official text that answers a question. It quotes, and never concludes. */
export function LawSearch() {
  const { t, lang } = useLang();
  const [q, setQ] = useState("");
  const [place, setPlace] = useState<Where>("IN");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (where: Where) => {
    if (q.trim().length < 2) return;
    setBusy(true);
    setError(null);
    try {
      setHits((await api<{ hits: Hit[] }>(`search?${new URLSearchParams({ q: q.trim(), place: where })}`)).hits);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="law-search stack" data-testid="law-search">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void run(place);
        }}
      >
        <label className="wide h3" htmlFor="law">
          {t(tx("Search the official texts", "आधिकारिक पाठ में खोजें"))}
        </label>
        <div className="row">
          <input
            id="law"
            className="input"
            maxLength={300}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t(tx("Someone used my card, how soon must I report it?", "अंग्रेज़ी में लिखें: someone used my card"))}
          />
          <Button type="submit" kind="solid" isDisabled={busy || q.trim().length < 2}>
            {busy ? t(tx("Searching", "खोज रहे हैं")) : t(tx("Search", "खोजें"))}
          </Button>
        </div>
        <Choices
          label={t(tx("Whose text", "किसका पाठ"))}
          value={place}
          onChange={(p) => {
            setPlace(p as Where);
            if (hits) void run(p as Where);
          }}
          options={(Object.keys(WHERE) as Where[]).map((k) => ({ id: k, label: t(WHERE[k]) }))}
        />
      </form>
      {error && (
        <p className="note bad" role="alert">
          <Icon name="cross" />
          {error}
        </p>
      )}
      <div aria-live="polite">
        {hits && !hits.length && <p>{t(tx("Nothing close. Try other words.", "कुछ नहीं मिला। दूसरे शब्द आज़माएँ।"))}</p>}
        {hits && hits.length > 0 && (
          <ol className="stack plain">
            {hits.map((h) => (
              <li key={h.id} className="hit">
                <p className="small">
                  <b>{h.publisher}</b> {h.title}
                  {h.spot && `, ${h.spot}`}
                </p>
                <blockquote lang="en">{h.text}</blockquote>
                <p className="small soft">
                  {t(tx("In force from", "लागू"))} {formatDay(h.from, lang === "hi" ? "hi-IN" : "en-GB")}.{" "}
                  <a href={h.url} target="_blank" rel="noreferrer">
                    {t(tx("Open the official text", "आधिकारिक पाठ खोलें"))}
                  </a>
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
      <p className="small soft">
        {t(
          tx(
            "This finds passages. It doesn't decide your case. Start one for a yes or no.",
            "यह अंश ढूँढता है, फ़ैसला नहीं करता। हाँ या ना के लिए मामला शुरू करें।",
          ),
        )}
      </p>
    </section>
  );
}
