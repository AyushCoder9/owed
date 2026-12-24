"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, api, errorText, type Me } from "../../lib/client/api";
import { auth } from "../../lib/client/auth";
import { tx, useLang } from "../../lib/i18n";
import { Icon, type IconName } from "../../ui/icons";
import { Button, LangSwitch } from "../../ui/parts";
import { ThemeButton, Wordmark } from "../site/chrome";

export const START = {
  title: tx("What do they owe you?", "उन पर आपका क्या बनता है?"),
  lead: tx(
    "Add one thing: a photo, a PDF, an email, a chat or a voice note.",
    "एक चीज़ जोड़ें: फ़ोटो, PDF, ईमेल, चैट या वॉइस नोट।",
  ),
};
type Ctx = { me: Me; setMe: (m: Me) => void };
const MeContext = createContext<Ctx | null>(null);
export const useMe = () => {
  const m = use(MeContext);
  if (!m) throw new Error("Shell is missing");
  return m;
};

const NAV: { href: string; label: ReturnType<typeof tx>; icon: IconName }[] = [
  { href: "/app", label: tx("Cases", "मामले"), icon: "belt" },
  { href: "/app/subscriptions", label: tx("Subscriptions", "सब्सक्रिप्शन"), icon: "repeat" },
  { href: "/app/outcomes", label: tx("What works", "क्या काम करता है"), icon: "flag" },
  { href: "/app/settings", label: tx("Settings", "सेटिंग्स"), icon: "gear" },
];

/** The app opens straight away. Someone new becomes a guest, with nothing to fill in. */
export function Shell({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  const { t } = useLang();
  const path = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const start = useCallback(async () => {
    setError(null);
    try {
      if (!signedIn) {
        const r = await auth.signIn.anonymous();
        if (r.error && r.error.status !== 400)
          throw new ApiError(
            r.error.status,
            r.error.status === 429
              ? {
                  code: "busy",
                  message: "Lots of people on your network are opening Owed.",
                  next: "Wait a few minutes, or sign in.",
                }
              : { code: "guest", message: "We couldn't open a guest session.", next: "Try again in a moment." },
          );
      }
      setMe(await api<Me>("me"));
    } catch (e) {
      setError(errorText(e));
    }
  }, [signedIn]);
  useEffect(() => {
    void start();
  }, [start]);
  const value = useMemo(() => (me ? { me, setMe } : null), [me]);

  return (
    <div className="shell">
      <a className="skip" href="#main">
        {t(tx("Skip to content", "सामग्री पर जाएँ"))}
      </a>
      <header className="app-head">
        <Wordmark />
        <nav aria-label={t(tx("App", "ऐप"))}>
          {NAV.map((n) => {
            const on =
              n.href === "/app"
                ? path === "/app" || path.startsWith("/app/case") || path === "/app/new"
                : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}>
                <Icon name={n.icon} size={20} />
                <span>{t(n.label)}</span>
              </Link>
            );
          })}
        </nav>
        <div className="row" style={{ "--gap": ".15rem" } as React.CSSProperties}>
          <ThemeButton />
          <LangSwitch />
        </div>
      </header>
      <main id="main" className="app-main">
        {me?.guest && (
          <p className="note guest">
            <Icon name="lock" />
            <span>
              {t(
                tx(
                  "You're a guest. Your cases stay in this browser's session until you sign in.",
                  "आप अतिथि हैं। साइन इन करने तक मामले इसी ब्राउज़र में रहते हैं।",
                ),
              )}{" "}
              <Link href="/sign-in">{t(tx("Keep them safe", "इन्हें सुरक्षित रखें"))}</Link>
            </span>
          </p>
        )}
        {error && (
          <div className="note bad" role="alert">
            <Icon name="cross" />
            <span>{error}</span>
            <Button size="small" onPress={() => void start()}>
              {t(tx("Try again", "फिर कोशिश करें"))}
            </Button>
          </div>
        )}
        {value ? (
          <MeContext value={value}>{children}</MeContext>
        ) : (
          !error && (
            <>
              {path === "/app/new" && (
                // The same words the screen opens with, so a slow phone has something to read straight away.
                <div className="drop">
                  <p className="wide h1">{t(START.title)}</p>
                  <p className="lead">{t(START.lead)}</p>
                </div>
              )}
              <div className="skeleton" role="status">
                <span className="sr">{t(tx("Opening", "खुल रहा है"))}</span>
              </div>
            </>
          )
        )}
      </main>
    </div>
  );
}
