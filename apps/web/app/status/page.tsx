import type { Text } from "@owed/core";
import { schema } from "@owed/db";
import { sql } from "drizzle-orm";
import { SitePage } from "../../features/site/page";
import { app } from "../../lib/server/app";
import { features } from "../../lib/server/features";
import { pageLang, titled } from "../../lib/server/lang";
import { nearLimits } from "../../lib/server/usage";
import { Icon } from "../../ui/icons";

export const generateMetadata = titled({ en: "Status", hi: "स्थिति" });
const ON: Text = { en: "On", hi: "चालू" },
  OFF: Text = { en: "Not connected", hi: "जुड़ा नहीं है" };
const say = (en: string, hi: string): Text => ({ en, hi });

export default async function Page() {
  const lang = await pageLang(),
    t = (x: Text) => x[lang],
    start = Date.now();
  const data = await app()
    .then(async ({ db }) => {
      const [late] = await db
        .select({ n: sql<number>`count(*)::int` })
        .from(schema.jobs)
        .where(sql`${schema.jobs.status} = 'waiting' and ${schema.jobs.runAt} < now() - interval '26 hours'`);
      const [last] = await db
        .select({ at: schema.sourceChecks.checkedAt })
        .from(schema.sourceChecks)
        .orderBy(sql`${schema.sourceChecks.checkedAt} desc`)
        .limit(1);
      return { late: late?.n ?? 0, last: last?.at ?? null, ms: Date.now() - start, near: await nearLimits() };
    })
    .catch(() => null);
  const f = features(),
    at = data?.last?.toISOString().slice(0, 16).replace("T", " ");
  const rows: [Text, boolean, Text][] = [
    [
      say("Rules and demo", "नियम और डेमो"),
      true,
      say(
        "Run in your browser, so they work even if everything below is down",
        "आपके ब्राउज़र में चलते हैं, इसलिए नीचे सब बंद हो तो भी काम करते हैं",
      ),
    ],
    [
      say("Saved cases", "सहेजे गए मामले"),
      data !== null,
      data
        ? say(`Database answered in ${data.ms} ms`, `डेटाबेस ने ${data.ms} ms में जवाब दिया`)
        : say("The database isn't answering", "डेटाबेस जवाब नहीं दे रहा"),
    ],
    [
      say("Reminders", "याद दिलाना"),
      data !== null && data.late === 0,
      data?.late ? say(`${data.late} running late`, `${data.late} देर से`) : say("On time", "समय पर"),
    ],
    [
      say("Daily rule check", "नियमों की रोज़ जाँच"),
      data?.last != null && Date.now() - data.last.getTime() < 50 * 3_600_000,
      at ? say(`Last run ${at} UTC`, `पिछली बार ${at} UTC`) : say("Has not run yet", "अभी नहीं चली"),
    ],
    [
      say("Free limits", "मुफ़्त सीमाएँ"),
      data !== null && data.near.length === 0,
      data?.near.length
        ? say(
            `Close to full: ${data.near.map((n) => n.name.en).join(", ")}`,
            `लगभग भर गई: ${data.near.map((n) => n.name.hi).join(", ")}`,
          )
        : say("Plenty of room", "काफ़ी जगह है"),
    ],
    [say("Alerts on your device", "डिवाइस पर सूचनाएँ"), f.push !== null, f.push ? ON : OFF],
    [
      say("Writing help", "लिखने में मदद"),
      f.model,
      f.model ? ON : say("Not connected. Letters use our templates", "जुड़ा नहीं है। पत्र हमारे साँचों से बनते हैं"),
    ],
    [say("Voice notes", "वॉइस नोट"), f.voice, f.voice ? ON : OFF],
    [say("Reading pictures online", "चित्र ऑनलाइन पढ़ना"), f.see, f.see ? ON : OFF],
    [say("Google sign-in", "Google साइन इन"), f.google, f.google ? ON : OFF],
    [say("Email forwarding", "ईमेल भेजना"), f.email !== null, f.email ? ON : OFF],
    [say("PayPal sandbox", "PayPal सैंडबॉक्स"), f.paypal, f.paypal ? ON : OFF],
  ];
  return (
    <SitePage prose>
      <h1 className="wide h1">
        {t(
          data ? say("Owed is working", "Owed ठीक चल रहा है") : say("Saved cases are down", "सहेजे गए मामले अभी नहीं खुल रहे"),
        )}
      </h1>
      <table className="table">
        <thead>
          <tr>
            <th>{t(say("Part", "हिस्सा"))}</th>
            <th>{t(say("State", "स्थिति"))}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, ok, note]) => (
            <tr key={name.en}>
              <td>
                <b>{t(name)}</b>
              </td>
              <td>
                <span className="row" style={{ flexWrap: "nowrap" }}>
                  <Icon
                    name={ok ? "check" : "cross"}
                    size={18}
                    style={{ color: ok ? "var(--returned)" : "var(--ink-2)", flex: "none" }}
                  />
                  {t(note)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </SitePage>
  );
}
