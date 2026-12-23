import { schema } from "@owed/db";
import { sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { SitePage } from "../../features/site/page";
import { app, currentUser, isAdmin } from "../../lib/server/app";
import { DAILY_ALL } from "../../lib/server/model";

export const metadata = { title: "Admin", robots: { index: false } };
/** Counts and failures only. Case contents are encrypted and can't be opened here. */
export default async function Page() {
  const user = await currentUser();
  if (!isAdmin(user?.email, user?.emailVerified)) notFound();
  const { db } = await app();
  const one = async (q: ReturnType<typeof sql>) =>
    ((await db.execute(q)) as unknown as { rows: { n: number }[] }).rows[0]?.n ?? 0;
  const [people, guests, cases, calls, bytes] = await Promise.all([
    one(sql`select count(*)::int n from "user" where not coalesce(is_anonymous, false)`),
    one(sql`select count(*)::int n from "user" where is_anonymous`),
    one(sql`select count(*)::int n from cases`),
    one(sql`select count(*)::int n from model_calls where created_at > now() - interval '1 day'`),
    one(sql`select (pg_database_size(current_database()) / 1048576)::int n`),
  ]);
  const [parked, changed, notes] = await Promise.all([
    db
      .select({ id: schema.jobs.id, error: schema.jobs.lastError, at: schema.jobs.createdAt })
      .from(schema.jobs)
      .where(sql`${schema.jobs.status} = 'parked'`)
      .limit(50),
    db.select().from(schema.sourceChecks).where(sql`${schema.sourceChecks.status} <> 'same'`),
    db.select().from(schema.feedback).orderBy(sql`${schema.feedback.createdAt} desc`).limit(50),
  ]);
  return (
    <SitePage prose>
      <h1 className="wide h1">Admin</h1>
      <table className="table">
        <tbody>
          {[
            ["Accounts", people],
            ["Guests", guests],
            ["Cases", cases],
            ["Model calls today", `${calls} of ${DAILY_ALL}`],
            ["Database", `${bytes} MB of 1,024`],
          ].map(([k, v]) => (
            <tr key={k}>
              <td>{k}</td>
              <td className="num">
                <b>{v}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Rules to recheck</h2>
      <ul>
        {changed.map((s) => (
          <li key={s.source}>
            <b>{s.status}</b> <a href={s.source}>{s.source}</a>
          </li>
        ))}
      </ul>
      <h2>Parked jobs</h2>
      {parked.length ? (
        <ul>
          {parked.map((j) => (
            <li key={j.id}>
              {j.at.toISOString().slice(0, 10)}: {j.error}
            </li>
          ))}
        </ul>
      ) : (
        <p>None.</p>
      )}
      <h2>Feedback</h2>
      {notes.length ? (
        <ul>
          {notes.map((n) => (
            <li key={n.id}>{n.text}</li>
          ))}
        </ul>
      ) : (
        <p>None.</p>
      )}
    </SitePage>
  );
}
