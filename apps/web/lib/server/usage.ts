import "server-only";
import type { Text } from "@owed/core";
import { BACKUP_ALL, schema } from "@owed/db";
import { inArray, sql } from "drizzle-orm";
import { app } from "./app";
import { DAILY_ALL } from "./model";
import { notify } from "./push";

export type Meter = { name: Text; used: number; of: number };
/** How much of each free allowance is gone. */
export async function meters(): Promise<Meter[]> {
  const { db } = await app();
  const one = async (q: ReturnType<typeof sql>) =>
    Number(((await db.execute(q)) as unknown as { rows: { n: number }[] }).rows[0]?.n ?? 0);
  const [bytes, calls, pages, mail] = await Promise.all([
    one(sql`select pg_database_size(current_database())::float8 n`),
    one(sql`select count(*)::int n from model_calls where created_at > now() - interval '1 day'`),
    one(sql`select pg_total_relation_size('backups')::float8 n`),
    one(sql`select count(*)::int n from inbound where created_at > now() - interval '1 day'`),
  ]);
  return [
    { name: { en: "database, in MB", hi: "डेटाबेस, MB में" }, used: Math.round(bytes / 1048576), of: 1024 },
    { name: { en: "model calls today", hi: "आज की मॉडल कॉल" }, used: calls, of: DAILY_ALL },
    {
      name: { en: "page backup, in MB", hi: "पन्नों का बैकअप, MB में" },
      used: Math.round(pages / 1e6),
      of: BACKUP_ALL / 1e6,
    },
    { name: { en: "emails today", hi: "आज के ईमेल" }, used: mail, of: 100 },
  ];
}
export const nearLimits = async () => (await meters()).filter((m) => m.used >= m.of * 0.7);

/** Tells the people who run this, once a day, while a limit is at least 70% used. */
export async function warnAdmins(): Promise<string[]> {
  const near = await nearLimits();
  const emails = (process.env.ADMIN_EMAILS ?? "").split(",").flatMap((s) => s.trim() || []);
  if (near.length && emails.length) {
    const { db } = await app();
    const people = await db.select({ id: schema.user.id }).from(schema.user).where(inArray(schema.user.email, emails));
    for (const p of people)
      await notify(p.id, {
        title: "A free limit is filling up",
        body: near.map((m) => `${m.name.en}: ${m.used} of ${m.of}`).join(". "),
        url: "/admin",
      }).catch(() => 0);
  }
  return near.map((m) => m.name.en);
}
