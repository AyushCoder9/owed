"use client";
import Link from "next/link";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Button, LangSwitch } from "../../ui/parts";

export function Wordmark() {
  return (
    <Link href="/" className="wordmark" aria-label="Owed">
      <Icon name="belt" size={24} />
      <span>Owed</span>
    </Link>
  );
}
function toggleTheme() {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "light" : "dark";
  // biome-ignore lint/suspicious/noDocumentCookie: the server reads this on the next visit, and Cookie Store is not in Safari.
  document.cookie = `theme=${root.dataset.theme};path=/;max-age=31536000;samesite=lax`;
}
export function ThemeButton() {
  const { t } = useLang();
  return (
    <Button
      kind="quiet"
      size="small"
      aria-label={t(tx("Switch light or dark", "हल्का या गहरा बदलें"))}
      onPress={toggleTheme}
    >
      <Icon name="sun" size={18} />
    </Button>
  );
}
export function SiteHeader({ tone = "" }: { tone?: "signal" | "" }) {
  const { t } = useLang();
  return (
    <header className={`site-head ${tone}`}>
      <Wordmark />
      <nav aria-label={t(tx("Main", "मुख्य"))}>
        <Link href="/rules">{t(tx("Rules", "नियम"))}</Link>
        <Link href="/quality">{t(tx("Quality", "गुणवत्ता"))}</Link>
        <Link href="/help">{t(tx("Help", "मदद"))}</Link>
      </nav>
      <div className="row" style={{ "--gap": ".25rem" } as React.CSSProperties}>
        <ThemeButton />
        <LangSwitch />
        <Link className="btn solid small" href="/app">
          {t(tx("Open Owed", "Owed खोलें"))}
        </Link>
      </div>
    </header>
  );
}
export function SiteFooter() {
  const { t } = useLang();
  return (
    <footer className="site-foot">
      <Wordmark />
      <p>
        {t(
          tx(
            "Owed gives information, not legal advice. It never holds your money or asks for card numbers.",
            "Owed जानकारी देता है, क़ानूनी सलाह नहीं। यह आपका पैसा नहीं रखता और कार्ड नंबर नहीं माँगता।",
          ),
        )}
      </p>
      <nav aria-label={t(tx("Footer", "फ़ुटर"))}>
        <Link href="/rules">{t(tx("Rules", "नियम"))}</Link>
        <Link href="/quality">{t(tx("Quality", "गुणवत्ता"))}</Link>
        <Link href="/help">{t(tx("Help", "मदद"))}</Link>
        <Link href="/status">{t(tx("Status", "स्थिति"))}</Link>
        <Link href="/changelog">{t(tx("Changes", "बदलाव"))}</Link>
        <Link href="/privacy">{t(tx("Privacy", "निजता"))}</Link>
        <Link href="/terms">{t(tx("Terms", "शर्तें"))}</Link>
      </nav>
    </footer>
  );
}
