"use client";
import { FACTS } from "@owed/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorText, type Me } from "../../lib/client/api";
import { auth } from "../../lib/client/auth";
import { dropAll } from "../../lib/client/originals";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Ask, Button, Choices, CopyButton, Switch } from "../../ui/parts";
import { useMe } from "./shell";

type Device = { token: string; userAgent?: string | null; updatedAt: Date };
const deviceName = (ua: string) => {
  const on = /iPhone|iPad/.test(ua) ? "iPhone" : (ua.match(/Android|Mac|Windows|Linux/)?.[0] ?? "?");
  const by = ua.match(/Edg|OPR|Firefox|Chrome|Safari/)?.[0] ?? "";
  return `${{ Edg: "Edge", OPR: "Opera" }[by] ?? by} · ${on}`;
};
/** Everywhere this account is signed in, with a way to sign the others out. */
function Devices() {
  const { t, lang } = useLang();
  const [list, setList] = useState<Device[] | null>(null);
  const [here, setHere] = useState<string | null>(null);
  useEffect(() => {
    void Promise.all([auth.listSessions(), auth.getSession()]).then(([all, now]) => {
      setList((all.data as Device[] | null) ?? []);
      setHere(now.data?.session.token ?? null);
    });
  }, []);
  if (!list?.length) return null;
  return (
    <section>
      <h2 className="wide h3">{t(tx("Signed in on", "यहाँ साइन इन है"))}</h2>
      <ul className="stack plain" data-testid="devices">
        {list.map((d) => (
          <li key={d.token} className="row between">
            <span>
              <b>{deviceName(d.userAgent ?? "")}</b>{" "}
              <span className="small soft">
                {d.token === here
                  ? t(tx("This device", "यह डिवाइस"))
                  : new Date(d.updatedAt).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-GB")}
              </span>
            </span>
            {d.token !== here && (
              <Button
                size="small"
                onPress={async () => {
                  const r = await auth.revokeSession({ token: d.token });
                  if (!r.error) setList(list.filter((x) => x.token !== d.token));
                }}
              >
                {t(tx("Sign it out", "साइन आउट करें"))}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SettingsScreen() {
  const { t } = useLang();
  const { me, setMe } = useMe();
  const router = useRouter();
  const [key, setKey] = useState("");
  const [word, setWord] = useState("");
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);
  const save = async (body: object, done?: string) => {
    try {
      setMe(await api<Me>("me", { method: "PATCH", body }));
      setNote(done ? { bad: false, text: done } : null);
    } catch (e) {
      setNote({ bad: true, text: errorText(e) });
    }
  };
  const alerts = async (on: boolean) => {
    if (on) {
      if (!me.features.push || !("PushManager" in window))
        return setNote({
          bad: true,
          text: t(
            tx(
              "This browser can't show alerts. Add the calendar below instead. On iPhone, add Owed to your home screen first.",
              "यह ब्राउज़र सूचनाएँ नहीं दिखा सकता। नीचे का कैलेंडर जोड़ें। iPhone पर पहले होम स्क्रीन पर जोड़ें।",
            ),
          ),
        });
      if ((await Notification.requestPermission()) !== "granted")
        return setNote({
          bad: true,
          text: t(
            tx(
              "Alerts are blocked for this site. Allow them in your browser settings.",
              "इस साइट की सूचनाएँ बंद हैं। ब्राउज़र सेटिंग में चालू करें।",
            ),
          ),
        });
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: me.features.push }));
        await api("push", { body: sub.toJSON() });
      } catch (e) {
        return setNote({ bad: true, text: errorText(e) });
      }
    }
    await save({ notify: on }, on ? t(tx("Alerts are on for this device.", "इस डिवाइस पर सूचनाएँ चालू हैं।")) : undefined);
  };
  const feed = `${typeof location === "undefined" ? "" : location.origin}/api/calendar/${me.settings.calendarToken}.ics`;
  const erase = async () => {
    try {
      await api("me", { method: "DELETE" });
      await dropAll();
      await auth.signOut().catch(() => {});
      router.push("/");
      router.refresh();
    } catch (e) {
      setNote({ bad: true, text: errorText(e) });
    }
  };

  return (
    <div className="settings">
      <h1 className="wide h1">{t(tx("Settings", "सेटिंग्स"))}</h1>
      {note && (
        <p className={`note ${note.bad ? "bad" : "good"}`} role="status">
          <Icon name={note.bad ? "cross" : "check"} />
          {note.text}
        </p>
      )}
      <section>
        <h2 className="wide h3">{t(tx("Account", "खाता"))}</h2>
        <div className="stack">
          {me.guest ? (
            <>
              <p>
                {t(
                  tx(
                    "You're a guest. Sign in to reach your cases from any device.",
                    "आप अतिथि हैं। किसी भी डिवाइस से मामले देखने के लिए साइन इन करें।",
                  ),
                )}
              </p>
              <Link className="btn solid" style={{ justifySelf: "start" }} href="/sign-in">
                {t(tx("Sign in or create an account", "साइन इन करें या खाता बनाएँ"))}
              </Link>
            </>
          ) : (
            <>
              <p>
                <b>{me.name}</b>
                {me.email && (
                  <>
                    <br />
                    <span className="soft">{me.email}</span>
                  </>
                )}
              </p>
              <div className="row">
                <Button
                  icon="key"
                  onPress={async () => {
                    const r = await auth.passkey.addPasskey({ name: navigator.platform || "This device" });
                    setNote(
                      r?.error
                        ? {
                            bad: true,
                            text: t(tx("The passkey wasn't saved. Try again.", "पासकी नहीं सहेजी गई। फिर कोशिश करें।")),
                          }
                        : { bad: false, text: t(tx("Passkey added.", "पासकी जोड़ी गई।")) },
                    );
                  }}
                >
                  {t(tx("Add a passkey", "पासकी जोड़ें"))}
                </Button>
                <Button
                  onPress={async () => {
                    await auth.signOut();
                    router.push("/");
                    router.refresh();
                  }}
                >
                  {t(tx("Sign out", "साइन आउट"))}
                </Button>
              </div>
            </>
          )}
        </div>
      </section>
      {!me.guest && <Devices />}
      <section>
        <h2 className="wide h3">{t(tx("Your country", "आपका देश"))}</h2>
        <div className="stack">
          <Choices
            label={t(tx("Your country", "आपका देश"))}
            value={me.settings.country ?? "ask"}
            onChange={(k) => void save({ country: k === "ask" ? null : k })}
            options={[
              { id: "ask", label: t(tx("Ask each time", "हर बार पूछें")) },
              ...Object.entries(FACTS.place.options).map(([id, label]) => ({ id, label: t(label) })),
            ]}
          />
          <p className="small soft">
            {t(
              tx(
                "New cases start here. You can change it in any case.",
                "नए मामले यहीं से शुरू होते हैं। हर मामले में बदल सकते हैं।",
              ),
            )}
          </p>
        </div>
      </section>
      <section>
        <h2 className="wide h3">{t(tx("Page backup", "पन्नों का बैकअप"))}</h2>
        <div className="stack">
          <Switch isSelected={me.settings.backup} onChange={(v) => void save({ backup: v })}>
            {t(tx("Keep encrypted copies of my pages", "मेरे पन्नों की एन्क्रिप्टेड प्रतियाँ रखें"))}
          </Switch>
          <p className="small soft">
            {t(
              tx(
                "Off, pages stay on the device you added them from. On, new pages open on every device you sign in to. Turning it off erases the copies.",
                "बंद हो तो पन्ने उसी डिवाइस पर रहते हैं। चालू हो तो नए पन्ने आपके हर डिवाइस पर खुलते हैं। बंद करने पर प्रतियाँ मिट जाती हैं।",
              ),
            )}
          </p>
        </div>
      </section>
      <section>
        <h2 className="wide h3">{t(tx("Reminders", "याद दिलाना"))}</h2>
        <div className="stack">
          <Switch isSelected={me.settings.notify} onChange={(v) => void alerts(v)}>
            {t(tx("Tell me when a company misses its date", "कंपनी तारीख़ चूके तो बताएँ"))}
          </Switch>
          <p className="small soft">
            {t(tx("Alerts never show a company name or amount.", "सूचना में कंपनी का नाम या राशि नहीं दिखती।"))}
          </p>
          <p>
            {t(
              tx(
                "Or see your dates in any calendar app. Keep this address private.",
                "या तारीख़ें किसी भी कैलेंडर में देखें। यह पता निजी रखें।",
              ),
            )}
          </p>
          <p className="code break">{feed}</p>
          <CopyButton text={feed}>{t(tx("Copy the calendar address", "कैलेंडर पता कॉपी करें"))}</CopyButton>
        </div>
      </section>
      <section>
        <h2 className="wide h3">{t(tx("Writing help", "लिखने में मदद"))}</h2>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void save({ modelKey: key.trim() }, t(tx("Key saved.", "कुंजी सहेजी गई।"))).then(() => setKey(""));
          }}
        >
          <p>
            {me.features.model
              ? `${me.used} / ${me.allowance} ${t(tx("used today", "आज उपयोग"))}`
              : t(
                  tx(
                    "Letters and checks work without a model. Add your own free Groq key to improve wording and read messier documents.",
                    "पत्र और जाँच बिना मॉडल के चलते हैं। बेहतर भाषा और कठिन दस्तावेज़ों के लिए अपनी मुफ़्त Groq कुंजी जोड़ें।",
                  ),
                )}
          </p>
          {me.settings.hasModelKey ? (
            <div className="row">
              <p>
                <Icon name="check" size={18} style={{ display: "inline", verticalAlign: "-.2em" }} />{" "}
                {t(tx("Your key is saved and encrypted.", "आपकी कुंजी एन्क्रिप्ट करके सहेजी है।"))}
              </p>
              <Button size="small" onPress={() => void save({ modelKey: null })}>
                {t(tx("Remove it", "हटाएँ"))}
              </Button>
            </div>
          ) : (
            <div className="row">
              <label className="sr" htmlFor="key">
                Groq API key
              </label>
              <input
                id="key"
                className="input code"
                style={{ width: "18rem" }}
                type="password"
                autoComplete="off"
                pattern="gsk_[A-Za-z0-9]{20,}"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="gsk_…"
              />
              <Button type="submit" isDisabled={!/^gsk_[A-Za-z0-9]{20,}$/.test(key.trim())}>
                {t(tx("Save the key", "कुंजी सहेजें"))}
              </Button>
            </div>
          )}
        </form>
      </section>
      <section>
        <h2 className="wide h3">{t(tx("Help others", "दूसरों की मदद"))}</h2>
        <div className="stack">
          <Switch isSelected={me.settings.shareOutcomes} onChange={(v) => void save({ shareOutcomes: v })}>
            {t(tx("Share results without my name", "बिना नाम के नतीजे साझा करें"))}
          </Switch>
          <p className="small soft">
            {t(
              tx(
                "Only the company, the kind of case, whether they paid and how long it took.",
                "केवल कंपनी, मामले का प्रकार, भुगतान हुआ या नहीं, और कितना समय लगा।",
              ),
            )}
          </p>
        </div>
      </section>
      <section>
        <h2 className="wide h3">{t(tx("Your data", "आपका डेटा"))}</h2>
        <div className="stack">
          <p>
            {t(
              tx(
                "Take a copy of everything we hold, including the log of every change.",
                "हमारे पास जो कुछ है उसकी प्रति लें, हर बदलाव की सूची सहित।",
              ),
            )}
          </p>
          <div className="row">
            <a className="btn" href="/api/export" download>
              <Icon name="download" />
              {t(tx("Export everything", "सब निर्यात करें"))}
            </a>
            <Ask
              title={t(tx("Delete everything?", "सब कुछ हटाएँ?"))}
              trigger={<Button icon="trash">{t(tx("Delete my account", "मेरा खाता हटाएँ"))}</Button>}
            >
              {() => (
                <>
                  <p>
                    {t(
                      tx(
                        "Every case, letter and date is erased now. We can't get it back.",
                        "हर मामला, पत्र और तारीख़ अभी मिट जाएगी। वापस नहीं आएगी।",
                      ),
                    )}
                  </p>
                  <label className="label" htmlFor="sure">
                    {t(tx("Type DELETE to go ahead", "आगे बढ़ने के लिए DELETE लिखें"))}
                  </label>
                  <input
                    id="sure"
                    className="input"
                    value={word}
                    onChange={(e) => setWord(e.target.value)}
                    autoComplete="off"
                  />
                  <Button kind="solid" isDisabled={word !== "DELETE"} onPress={() => void erase()}>
                    {t(tx("Erase everything", "सब मिटाएँ"))}
                  </Button>
                </>
              )}
            </Ask>
          </div>
        </div>
      </section>
    </div>
  );
}
