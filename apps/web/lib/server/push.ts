import "server-only";
import { schema } from "@owed/db";
import { eq } from "drizzle-orm";
import { sendNotification } from "web-push";
import { app, SITE } from "./app";

type Note = { title: string; body: string; url: string };
/** Notifications never name the company or the amount, because they can show on a locked screen. */
export async function notify(userId: string, note: Note): Promise<number> {
  const { NEXT_PUBLIC_VAPID_KEY: pub, VAPID_PRIVATE_KEY: priv } = process.env;
  if (!pub || !priv) return 0;
  const { db } = await app();
  const targets = await db.select().from(schema.pushTargets).where(eq(schema.pushTargets.userId, userId));
  let sent = 0;
  for (const t of targets) {
    try {
      await sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, JSON.stringify(note), {
        vapidDetails: { subject: SITE, publicKey: pub, privateKey: priv },
        TTL: 86_400,
        timeout: 10_000,
      });
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      // Gone for good: the browser dropped the subscription.
      if (status === 404 || status === 410)
        await db.delete(schema.pushTargets).where(eq(schema.pushTargets.endpoint, t.endpoint));
      else throw e;
    }
  }
  return sent;
}
