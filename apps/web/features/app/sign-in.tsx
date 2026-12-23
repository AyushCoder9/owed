"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "../../lib/client/api";
import { auth } from "../../lib/client/auth";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Button, Choices } from "../../ui/parts";

const GENERIC = tx("That didn't work. Try again.", "यह नहीं हुआ। फिर कोशिश करें।");
export function SignIn({ google }: { google: boolean }) {
  const { t } = useLang();
  const router = useRouter();
  const [mode, setMode] = useState<"new" | "back">("new");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isNew = mode === "new";
  const go = async (work: () => Promise<{ error?: { message?: string } | null } | undefined>) => {
    setBusy(true);
    setError(null);
    try {
      const r = await work();
      if (r?.error) setError(r.error.message ?? t(GENERIC));
      else {
        router.push("/app");
        router.refresh();
      }
    } catch {
      setError(t(GENERIC));
    } finally {
      setBusy(false);
    }
  };
  const passkey = () =>
    go(async () => {
      if (!isNew) return auth.signIn.passkey();
      // A passkey needs an account to belong to, so a new visitor is a guest for a moment first.
      if (!(await auth.getSession()).data) {
        const g = await auth.signIn.anonymous();
        if (g.error) return g;
      }
      const r = await auth.passkey.addPasskey({ name: name.trim() || "Owed" });
      if (r?.error)
        return {
          error: {
            message: t(
              tx(
                "The passkey wasn't saved. Try again, or use an email.",
                "पासकी नहीं सहेजी गई। फिर कोशिश करें या ईमेल का उपयोग करें।",
              ),
            ),
          },
        };
      await api("me", { method: "PUT", body: { name: name.trim() || "You" } });
      return r;
    });
  return (
    <div className="signin">
      <h1 className="wide h1">
        {isNew ? t(tx("Keep your cases safe", "अपने मामले सुरक्षित रखें")) : t(tx("Welcome back", "फिर से स्वागत है"))}
      </h1>
      <Choices
        label={t(tx("New or returning", "नए या पुराने"))}
        value={mode}
        onChange={(m) => {
          setMode(m as typeof mode);
          setError(null);
        }}
        options={[
          { id: "new", label: t(tx("I'm new", "मैं नया हूँ")) },
          { id: "back", label: t(tx("I have an account", "मेरा खाता है")) },
        ]}
      />
      {isNew && (
        <div className="field">
          <label htmlFor="name">{t(tx("Your name, as it should appear on letters", "आपका नाम, जैसा पत्रों पर हो"))}</label>
          <input
            id="name"
            className="input"
            autoComplete="name"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
      )}
      <div className="stack">
        <Button kind="solid" icon="key" isDisabled={busy || (isNew && !name.trim())} onPress={() => void passkey()}>
          {isNew ? t(tx("Use a passkey", "पासकी से बनाएँ")) : t(tx("Sign in with a passkey", "पासकी से साइन इन"))}
        </Button>
        <p className="small soft">
          {t(
            tx(
              "A passkey is your fingerprint, face or screen lock. Nothing to remember.",
              "पासकी यानी आपका फ़िंगरप्रिंट, चेहरा या स्क्रीन लॉक। कुछ याद नहीं रखना।",
            ),
          )}
        </p>
        {google && (
          <Button
            isDisabled={busy}
            onPress={() => void go(() => auth.signIn.social({ provider: "google", callbackURL: "/app" }))}
          >
            {t(tx("Continue with Google", "Google से जारी रखें"))}
          </Button>
        )}
      </div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void go(() =>
            isNew ? auth.signUp.email({ name: name.trim(), email, password }) : auth.signIn.email({ email, password }),
          );
        }}
      >
        <h2 className="wide h3">{t(tx("Or use an email", "या ईमेल का उपयोग करें"))}</h2>
        <div className="field">
          <label htmlFor="email">{t(tx("Email", "ईमेल"))}</label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete={isNew ? "email" : "username"}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">{t(tx("Password, 10 characters or more", "पासवर्ड, 10 या अधिक अक्षर"))}</label>
          <input
            id="password"
            className="input"
            type="password"
            minLength={10}
            autoComplete={isNew ? "new-password" : "current-password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {isNew && (
          <p className="small soft">
            {t(
              tx(
                "We can't email you a reset link yet. Save the password in your browser, or add a passkey too.",
                "हम अभी रीसेट लिंक नहीं भेज सकते। पासवर्ड ब्राउज़र में सहेजें या पासकी भी जोड़ें।",
              ),
            )}
          </p>
        )}
        <Button type="submit" isDisabled={busy || (isNew && !name.trim())}>
          {isNew ? t(tx("Create the account", "खाता बनाएँ")) : t(tx("Sign in", "साइन इन"))}
        </Button>
      </form>
      {error && (
        <p className="note bad" role="alert">
          <Icon name="cross" />
          {error}
        </p>
      )}
    </div>
  );
}
