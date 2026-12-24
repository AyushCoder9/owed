"use client";
import { type Action, CASE_TYPES, type CaseType, type Doc, readFacts, redact } from "@owed/core";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FileTrigger } from "react-aria-components";
import { ApiError, api, errorText, sendActions } from "../../lib/client/api";
import { backUp, saveOriginal } from "../../lib/client/originals";
import { CannotRead, hashOf, type ReadResult, readFile } from "../../lib/client/read-file";
import { tx, useLang } from "../../lib/i18n";
import { Icon, TYPE_ICON } from "../../ui/icons";
import { Button, Consent } from "../../ui/parts";
import { useMe } from "./shell";

const WHY = {
  type: tx(
    "We can't open that kind of file. Use a photo, PDF, email, chat export or voice note.",
    "यह फ़ाइल नहीं खुलती। फ़ोटो, PDF, ईमेल, चैट या वॉइस नोट दें।",
  ),
  size: tx(
    "That file is over 25 MB. Take a photo of the part that matters.",
    "फ़ाइल 25 MB से बड़ी है। ज़रूरी हिस्से की फ़ोटो लें।",
  ),
  empty: tx(
    "We couldn't find any text. Try a sharper photo in better light, or type what it says.",
    "कोई टेक्स्ट नहीं मिला। साफ़ फ़ोटो लें या लिखकर बताएँ।",
  ),
  locked: tx(
    "That PDF has a password. Save a copy without one and add that.",
    "इस PDF में पासवर्ड है। बिना पासवर्ड की प्रति जोड़ें।",
  ),
  slow: tx(
    "The reader is taking too long to download. Check your connection and try again, or paste the text.",
    "रीडर डाउनलोड होने में बहुत समय ले रहा है। कनेक्शन जाँचें और फिर कोशिश करें, या टेक्स्ट चिपकाएँ।",
  ),
  voice: tx("Voice notes aren't switched on yet. Type what happened instead.", "वॉइस नोट अभी चालू नहीं है। लिखकर बताएँ।"),
};
const STEP = {
  loading: tx("Getting the reader ready", "रीडर तैयार हो रहा है"),
  reading: tx("Reading it on your device", "आपके डिवाइस पर पढ़ा जा रहा है"),
  listening: tx("Listening", "सुना जा रहा है"),
  saving: tx("Checking the rules", "नियम जाँचे जा रहे हैं"),
};

/** Turns a file or pasted text into one step for the case. Only masked text leaves the device. */
export function useAdd(existing?: { id: string; type: CaseType | null; add: (a: Action[]) => Promise<boolean> }) {
  const { me } = useMe();
  const { t } = useLang();
  const router = useRouter();
  const [step, setStep] = useState<keyof typeof STEP | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState<((yes: boolean) => void) | null>(null);

  const save = useCallback(
    async (read: ReadResult, name: string, hash?: string): Promise<string | null> => {
      setStep("saving");
      const model = existing?.type
        ? undefined
        : await import("@owed/ai/trained").then((m) => m.TYPES).catch(() => undefined);
      const local = readFacts(read.text, existing?.type, model);
      const { text } = redact(read.text, local.facts);
      const facts = [...local.facts];
      if (local.type && (me.features.model || me.settings.hasModelKey)) {
        // A model may fill gaps. It never replaces something the reader already found.
        const more = await api<{ facts: typeof facts }>("read", {
          body: { text: text.slice(0, 12_000), type: local.type },
        }).catch(() => ({ facts: [] }));
        facts.push(...more.facts.filter((f) => !facts.some((x) => x.key === f.key)));
      }
      const id = `d_${crypto.randomUUID().slice(0, 13)}`;
      const doc: Doc = {
        id,
        name: name.slice(0, 200),
        kind: read.kind,
        text,
        addedAt: new Date().toISOString(),
        ...(hash ? { hash } : {}),
        ...(read.words
          ? {
              words: read.words
                .slice(0, 4000)
                .map((w) => ({ ...w, x: +w.x.toFixed(4), y: +w.y.toFixed(4), w: +w.w.toFixed(4), h: +w.h.toFixed(4) })),
            }
          : {}),
      };
      const actions: Action[] = [{ type: "add-doc", doc, caseType: local.type, facts }];
      if (read.pages.length) await saveOriginal(id, read.pages);
      // The page is safe on this device either way, so the case never waits for its backup.
      const copy = (caseId: string) => {
        if (me.settings.backup && read.pages.length) void backUp(id, caseId, read.pages);
      };
      if (existing) {
        if (!(await existing.add(actions))) return null;
        copy(existing.id);
        return id;
      }
      if (me.settings.country && !facts.some((f) => f.key === "place"))
        actions.push({ type: "set-fact", key: "place", value: me.settings.country });
      const saved = await sendActions(null, actions);
      copy(saved.case.id);
      router.push(`/app/case/${saved.case.id}?scan=1`);
      return id;
    },
    [existing, me, router],
  );

  const run = useCallback(
    async (work: () => Promise<string | null>) => {
      setError(null);
      try {
        return await work();
      } catch (e) {
        setError(
          e instanceof CannotRead
            ? t(WHY[e.why])
            : e instanceof ApiError
              ? errorText(e)
              : t(
                  tx(
                    "We couldn't read that file. Try a photo of it, or type what it says.",
                    "फ़ाइल नहीं पढ़ी गई। उसकी फ़ोटो लें या लिखकर बताएँ।",
                  ),
                ),
        );
        return null;
      } finally {
        setStep(null);
      }
    },
    [t],
  );

  const addFile = useCallback(
    (file: File) =>
      run(async () => {
        const read = await readFile(
          file,
          setStep,
          async (f) => {
            if (!me.features.voice && !me.settings.hasModelKey) throw new CannotRead("voice");
            const form = new FormData();
            form.set("file", f);
            return (await api<{ text: string }>("transcribe", { form })).text;
          },
          async (pages) => {
            if (!me.features.see && !me.settings.hasModelKey) return null;
            const yes = await new Promise<boolean>((done) => setConsent(() => done));
            setConsent(null);
            if (!yes) return null;
            const texts: string[] = [];
            for (const p of pages.slice(0, 4)) {
              const form = new FormData();
              form.set("file", new File([p], "page.jpg", { type: "image/jpeg" }));
              texts.push((await api<{ text: string }>("see", { form })).text);
            }
            return texts.join("\n");
          },
        );
        return save(read, file.name || "document", await hashOf(file));
      }),
    [run, save, me],
  );
  const addText = useCallback(
    (text: string, name: string) => run(() => save({ kind: "text", text, pages: [] }, name)),
    [run, save],
  );
  const ask = consent && (
    <Consent
      title={t(tx("Read this picture online?", "यह चित्र ऑनलाइन पढ़ें?"))}
      yes={t(tx("Send the picture", "चित्र भेजें"))}
      no={t(tx("Keep it on my device", "मेरे डिवाइस पर रखें"))}
      onAnswer={consent}
    >
      {t(
        tx(
          "The reader on your device can't make out this page. We can send the whole picture to Groq, a model provider, to read it. Nothing in a picture can be hidden first, so leave out pages with a full card or ID number.",
          "आपके डिवाइस का रीडर यह पन्ना नहीं पढ़ पाया। हम पूरा चित्र पढ़ने के लिए Groq नाम की सेवा को भेज सकते हैं। चित्र में कुछ भी पहले छिपाया नहीं जा सकता, इसलिए पूरे कार्ड या ID नंबर वाले पन्ने न भेजें।",
        ),
      )}
    </Consent>
  );
  return { addFile, addText, ask, busy: step ? t(STEP[step]) : null, error };
}

type Mail = { id: string; from: string; subject: string; text: string };
export function Add() {
  const { t } = useLang();
  const { me } = useMe();
  const router = useRouter();
  const { addFile, addText, ask, busy, error } = useAdd();
  const [text, setText] = useState("");
  const [over, setOver] = useState(false);
  const [mail, setMail] = useState<Mail[]>([]);
  const [failed, setFailed] = useState<string | null>(null);
  const shared = useRef(false);

  useEffect(() => {
    void api<{ inbox: Mail[] }>("inbox")
      .then((r) => setMail(r.inbox))
      .catch(() => {});
  }, []);
  useEffect(() => {
    // Files sent from another app's share menu are parked by the service worker until this page opens.
    if (shared.current || !new URLSearchParams(location.search).has("shared") || !("caches" in window)) return;
    shared.current = true;
    void caches.open("shared").then(async (c) => {
      const hit = await c.match("/shared-file"),
        words = await c.match("/shared-text");
      await Promise.all([c.delete("/shared-file"), c.delete("/shared-text")]);
      if (hit)
        await addFile(
          new File([await hit.blob()], decodeURIComponent(hit.headers.get("x-name") ?? "shared"), {
            type: hit.headers.get("content-type") ?? "",
          }),
        );
      else if (words) await addText(await words.text(), "shared.txt");
    });
  }, [addFile, addText]);
  const byType = async (caseType: CaseType) => {
    try {
      const s = await sendActions(null, [
        { type: "set-type", caseType },
        ...(me.settings.country
          ? [{ type: "set-fact" as const, key: "place" as const, value: me.settings.country }]
          : []),
      ]);
      router.push(`/app/case/${s.case.id}`);
    } catch (e) {
      setFailed(errorText(e));
    }
  };

  return (
    <div className="stack" style={{ "--gap": "2rem" } as React.CSSProperties}>
      {ask}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: dropping is an extra. The buttons inside do the same. */}
      <div
        className="drop"
        data-over={over}
        data-busy={busy !== null}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files[0];
          if (f && !busy) void addFile(f);
        }}
      >
        {busy ? (
          <p className="wide h2" role="status">
            {busy}
            <span className="drop-beam" aria-hidden="true" />
          </p>
        ) : (
          <>
            <h1 className="wide h1">{t(tx("What do they owe you?", "उन पर आपका क्या बनता है?"))}</h1>
            <p className="lead">
              {t(
                tx(
                  "Add one thing: a photo, a PDF, an email, a chat or a voice note.",
                  "एक चीज़ जोड़ें: फ़ोटो, PDF, ईमेल, चैट या वॉइस नोट।",
                ),
              )}
            </p>
            <div className="row">
              <FileTrigger
                acceptedFileTypes={["image/*"]}
                defaultCamera="environment"
                onSelect={(l) => {
                  const f = l?.[0];
                  if (f) void addFile(f);
                }}
              >
                <Button kind="solid" icon="camera" className="camera">
                  {t(tx("Take a photo", "फ़ोटो लें"))}
                </Button>
              </FileTrigger>
              <FileTrigger
                acceptedFileTypes={["image/*", "application/pdf", "text/plain", ".eml", ".txt", "audio/*"]}
                onSelect={(l) => {
                  const f = l?.[0];
                  if (f) void addFile(f);
                }}
              >
                <Button kind="solid" icon="doc">
                  {t(tx("Choose a file", "फ़ाइल चुनें"))}
                </Button>
              </FileTrigger>
              <p className="drop-hint small">{t(tx("or drop it here", "या यहाँ छोड़ें"))}</p>
            </div>
          </>
        )}
      </div>
      {(error || failed) && (
        <p className="note bad" role="alert">
          <Icon name="cross" />
          {error ?? failed}
        </p>
      )}
      <p className="note">
        <Icon name="lock" />
        {t(
          me.settings.backup
            ? tx(
                "The file is read on this device. We save its text, with card, account, ID and phone numbers hidden, and an encrypted copy of the pages because backup is on.",
                "फ़ाइल इसी डिवाइस पर पढ़ी जाती है। हम उसका टेक्स्ट रखते हैं, कार्ड, खाता, ID और फ़ोन नंबर छिपाकर, और बैकअप चालू होने से पन्नों की एन्क्रिप्टेड प्रति भी।",
              )
            : tx(
                "The file stays on this device. We save only its text, with card, account, ID and phone numbers hidden.",
                "फ़ाइल इसी डिवाइस पर रहती है। हम केवल उसका टेक्स्ट रखते हैं, कार्ड, खाता, ID और फ़ोन नंबर छिपाकर।",
              ),
        )}
      </p>

      {mail.length > 0 && (
        <section className="stack">
          <h2 className="wide h3">{t(tx("Forwarded to you", "आपको भेजे गए"))}</h2>
          {mail.map((m) => (
            <div key={m.id} className="row between mail">
              <div>
                <b>{m.subject || t(tx("No subject", "विषय नहीं"))}</b>
                <p className="small soft">{m.from}</p>
              </div>
              <Button
                size="small"
                isDisabled={busy !== null}
                onPress={async () => {
                  if (
                    await addText(`From: ${m.from}\nSubject: ${m.subject}\n\n${m.text}`, `${m.subject || "email"}.eml`)
                  )
                    void api("inbox", { method: "DELETE", body: { id: m.id } });
                }}
              >
                {t(tx("Start a case", "मामला शुरू करें"))}
              </Button>
            </div>
          ))}
        </section>
      )}

      <div className="add-more">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) void addText(text.trim(), t(tx("Your notes", "आपके नोट्स")));
          }}
        >
          <label className="wide h3" htmlFor="paste">
            {t(tx("Or paste the message", "या संदेश चिपकाएँ"))}
          </label>
          <textarea
            id="paste"
            className="input"
            rows={5}
            maxLength={60000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <Button type="submit" kind="solid" isDisabled={!text.trim() || busy !== null}>
            {t(tx("Check it", "जाँचें"))}
          </Button>
        </form>
        <section className="stack">
          <h2 className="wide h3">{t(tx("Nothing to add? Pick what happened", "जोड़ने को कुछ नहीं? बताएँ क्या हुआ"))}</h2>
          <ul className="types">
            {(Object.keys(CASE_TYPES) as CaseType[]).map((k) => (
              <li key={k}>
                <Button kind="quiet" isDisabled={busy !== null} onPress={() => void byType(k)}>
                  <Icon name={TYPE_ICON[k]} size={24} />
                  {t(CASE_TYPES[k])}
                </Button>
              </li>
            ))}
          </ul>
          {me.features.email && (
            <p className="small soft">
              {t(tx("You can also forward emails to", "ईमेल यहाँ भी भेज सकते हैं"))}{" "}
              <span className="code">
                case-{me.settings.inboundToken}@{me.features.email}
              </span>
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
