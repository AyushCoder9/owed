import { timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { app, secret } from "../../../../lib/server/app";
import { open, Refusal } from "../../../../lib/server/http";
import { armToday, runJobs } from "../../../../lib/server/jobs";
import { checkSources } from "../../../../lib/server/sources";
import { warnAdmins } from "../../../../lib/server/usage";

export const maxDuration = 120;
export const GET = open(async (req) => {
  const given = Buffer.from(req.headers.get("authorization") ?? ""),
    wanted = Buffer.from(`Bearer ${secret("CRON_SECRET")}`);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted))
    throw new Refusal(401, "not-you", "That call isn't allowed.", "Nothing to do.");
  const { db } = await app();
  const jobs = await runJobs();
  const armed = await armToday();
  const sources = await checkSources();
  // Guests who never came back, and records that have done their job.
  await db.execute(
    sql`delete from "user" where is_anonymous and updated_at < now() - interval '90 days' and not exists (select 1 from session where session.user_id = "user".id and session.expires_at > now())`,
  );
  await db.execute(sql`delete from requests where created_at < now() - interval '7 days'`);
  await db.execute(sql`delete from limits where resets_at < now() - interval '1 day'`);
  await db.execute(sql`delete from model_calls where created_at < now() - interval '90 days'`);
  return { jobs, armed, sources, nearLimits: await warnAdmins() };
}, 10);
