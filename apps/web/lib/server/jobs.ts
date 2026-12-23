import "server-only";
import { runDueJobs, schema } from "@owed/db";
import { Client } from "@upstash/qstash";
import { and, eq, sql } from "drizzle-orm";
import { app, SITE, storeFor } from "./app";
import { notify } from "./push";

export async function runJobs() {
  const { db } = await app();
  return runDueJobs(db, async (job) => {
    const store = await storeFor(job.userId);
    if (!(await store.settings()).notify) return;
    await notify(job.userId, {
      title: "Their time is up",
      body: "A company hasn't answered you. See your next step.",
      url: `/app/case/${job.caseId}`,
    });
  });
}

/** The database is the truth. This only asks QStash to wake us at each time a job comes due today. */
export async function armToday(): Promise<number> {
  if (!process.env.QSTASH_TOKEN) return 0;
  const { db } = await app();
  const j = schema.jobs;
  const times = await db
    .selectDistinct({ at: j.runAt })
    .from(j)
    .where(and(eq(j.status, "waiting"), sql`${j.runAt} between now() and now() + interval '25 hours'`))
    .limit(100);
  const q = new Client({ token: process.env.QSTASH_TOKEN, baseUrl: process.env.QSTASH_URL });
  for (const { at } of times)
    await q.publishJSON({
      url: `${SITE}/api/jobs/run`,
      body: {},
      notBefore: Math.ceil(at.getTime() / 1000),
      deduplicationId: `jobs-${at.getTime()}`,
      retries: 3,
    });
  return times.length;
}
