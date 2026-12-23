import { schema } from "@owed/db";
import { sql } from "drizzle-orm";
import { SitePage } from "../../features/site/page";
import { app } from "../../lib/server/app";
import { features } from "../../lib/server/features";
import { Icon } from "../../ui/icons";

export const metadata = { title: "Status" };
export default async function Page() {
  const start = Date.now();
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
      return { late: late?.n ?? 0, last: last?.at ?? null };
    })
    .catch(() => null);
  const f = features();
  const rows: [string, boolean, string][] = [
    ["Rules and demo", true, "Run in your browser, so they work even if everything below is down"],
    [
      "Saved cases",
      data !== null,
      data ? `Database answered in ${Date.now() - start} ms` : "The database isn't answering",
    ],
    ["Reminders", data !== null && data.late === 0, data?.late ? `${data.late} running late` : "On time"],
    [
      "Daily rule check",
      data?.last != null && Date.now() - data.last.getTime() < 50 * 3_600_000,
      data?.last ? `Last run ${data.last.toISOString().slice(0, 16).replace("T", " ")} UTC` : "Has not run yet",
    ],
    ["Alerts on your device", f.push !== null, f.push ? "On" : "Not connected"],
    ["Writing help", f.model, f.model ? "On" : "Not connected. Letters use our templates"],
    ["Voice notes", f.voice, f.voice ? "On" : "Not connected"],
    ["Email forwarding", f.email !== null, f.email ? "On" : "Not connected"],
    ["PayPal sandbox", f.paypal, f.paypal ? "On" : "Not connected"],
  ];
  return (
    <SitePage prose>
      <h1 className="wide h1">{data ? "Owed is working" : "Saved cases are down"}</h1>
      <table className="table">
        <thead>
          <tr>
            <th>Part</th>
            <th>State</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, ok, note]) => (
            <tr key={name}>
              <td>
                <b>{name}</b>
              </td>
              <td>
                <span className="row" style={{ flexWrap: "nowrap" }}>
                  <Icon
                    name={ok ? "check" : "cross"}
                    size={18}
                    style={{ color: ok ? "var(--returned)" : "var(--ink-2)", flex: "none" }}
                  />
                  {note}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </SitePage>
  );
}
