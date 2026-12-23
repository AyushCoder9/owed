"use client";
import { formatDay } from "@owed/core";
import { RULES } from "@owed/rules";
import Link from "next/link";
import { tx, useLang } from "../../lib/i18n";
import { Icon } from "../../ui/icons";
import { Demo } from "../demo/demo";
import { SiteFooter, SiteHeader } from "./chrome";

const LAW = RULES.filter((r) => r.source.copy);
const CHANGES = ["in.rbi.fraud.2017", "in.rbi.fraud.2027", "eu.261.delay.2004", "eu.261.delay.2027"].map(
  (id) => RULES.find((r) => r.id === id)!,
);

export function Home() {
  const { t, lang } = useLang();
  const locale = lang === "hi" ? "hi-IN" : "en-GB";
  return (
    <>
      <a className="skip" href="#demo">
        {t(tx("Skip to the demo", "डेमो पर जाएँ"))}
      </a>
      <SiteHeader tone="signal" />
      <main>
        <Demo>
          <div className="hero-copy">
            <h1 className="wide">{t(tx("What’s yours comes back around.", "जो आपका है, लौटकर आता है।"))}</h1>
            <div className="hero-side">
              <p>
                {t(
                  tx(
                    "Add a receipt, an email or a photo. Owed works out if a company owes you money, shows the rule, and helps you get it back.",
                    "रसीद, ईमेल या फ़ोटो जोड़ें। Owed बताता है कि कंपनी पर आपका पैसा बनता है या नहीं, नियम दिखाता है, और वापस पाने में मदद करता है।",
                  ),
                )}
              </p>
              <div className="row">
                <a className="btn solid" href="#demo">
                  {t(tx("Try it now", "अभी आज़माएँ"))}
                  <Icon name="down" />
                </a>
                <Link className="btn" href="/app">
                  {t(tx("Open Owed", "Owed खोलें"))}
                </Link>
              </div>
            </div>
          </div>
        </Demo>

        <section className="split-sign">
          <h2 className="wide">
            {t(tx("AI reads and writes. Code decides.", "AI पढ़ता और लिखता है। फ़ैसला कोड करता है।"))}
          </h2>
          <div className="signs">
            <div>
              <Icon name="scan" size={44} />
              <p>
                <b>{t(tx("Reads your document on your device.", "आपका दस्तावेज़ आपके डिवाइस पर पढ़ता है।"))}</b>{" "}
                {t(tx("Each fact stays tied to the words it came from.", "हर तथ्य अपने मूल शब्दों से जुड़ा रहता है।"))}
              </p>
            </div>
            <div>
              <Icon name="shield" size={44} />
              <p>
                <b>{t(tx("Checks it against dated rules.", "तारीख़ वाले नियमों से जाँचता है।"))}</b>{" "}
                {t(tx("Yes, no, or one more question. Never a guess.", "हाँ, नहीं, या एक और सवाल। अंदाज़ा कभी नहीं।"))}
              </p>
            </div>
            <div>
              <Icon name="letter" size={44} />
              <p>
                <b>{t(tx("Writes the claim and follows up.", "दावा लिखता है और पीछा करता है।"))}</b>{" "}
                {t(tx("You read it and you press send.", "पढ़ते आप हैं, भेजते भी आप हैं।"))}
              </p>
            </div>
          </div>
        </section>

        <section className="law">
          <div className="stack">
            <h2 className="wide h1">{t(tx("The law depends on the day it happened", "क़ानून घटना के दिन पर निर्भर है"))}</h2>
            <p className="lead">
              {t(
                tx(
                  "Rules change. Owed keeps each version with its dates and uses the one in force on your day.",
                  "नियम बदलते हैं। Owed हर संस्करण को तारीख़ के साथ रखता है और आपके दिन वाला लागू करता है।",
                ),
              )}
            </p>
            <p>
              <Link href="/rules">
                {lang === "hi" ? `सभी ${LAW.length} नियम देखें` : `See all ${LAW.length} rules and their sources`}
              </Link>
            </p>
          </div>
          <ol className="versions">
            {CHANGES.map((r) => (
              <li key={r.id}>
                <p className="wide">{t(r.title)}</p>
                <p className="num small">
                  {r.inForce.to
                    ? `${t(tx("Until", "तक"))} ${formatDay(r.inForce.to, locale)}`
                    : `${t(tx("From", "से"))} ${formatDay(r.inForce.from, locale)}`}
                </p>
                <blockquote>{r.source.quote}</blockquote>
              </li>
            ))}
          </ol>
        </section>

        <section className="closing">
          <h2 className="wide">{t(tx("Something not come back?", "कुछ वापस नहीं आया?"))}</h2>
          <Link className="btn solid big-btn" href="/app">
            {t(tx("Check it now, no account needed", "अभी जाँचें, खाता ज़रूरी नहीं"))}
            <Icon name="arrow" />
          </Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
