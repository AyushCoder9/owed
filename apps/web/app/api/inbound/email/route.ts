import { Store, schema } from "@owed/db";
import { eq } from "drizzle-orm";
import { Webhook } from "svix";
import { z } from "zod";
import { app } from "../../../../lib/server/app";
import { open, Refusal } from "../../../../lib/server/http";
import { notify } from "../../../../lib/server/push";

const Event = z.object({
  type: z.string(),
  data: z
    .object({
      email_id: z.string().regex(/^[\w-]{8,80}$/),
      from: z.string().max(400),
      to: z.array(z.string().max(400)).max(50),
      subject: z.string().max(1000).nullish(),
    })
    .passthrough(),
});
const Email = z.object({ text: z.string().nullish(), html: z.string().nullish() });

/** Mail forwarded to a user's private address. It waits in their inbox and is never acted on by itself. */
export const POST = open(async (req) => {
  const { RESEND_API_KEY: key, RESEND_WEBHOOK_SECRET: secret } = process.env;
  if (!key || !secret) throw new Refusal(503, "no-email", "Email isn't switched on.", "Add the text by hand.");
  let event: z.infer<typeof Event>;
  try {
    event = Event.parse(new Webhook(secret).verify(await req.text(), Object.fromEntries(req.headers)));
  } catch {
    throw new Refusal(401, "bad-signature", "That message isn't signed.", "Nothing to do.");
  }
  if (event.type !== "email.received") return { ok: true };
  const token = event.data.to.map((t) => t.match(/case-([a-z0-9]{16,40})@/i)?.[1]?.toLowerCase()).find(Boolean);
  const { db, vault } = await app();
  const [owner] = token
    ? await db
        .select({ id: schema.settings.userId })
        .from(schema.settings)
        .where(eq(schema.settings.inboundToken, token))
    : [];
  // The same answer either way, so nobody can test which addresses exist.
  if (!owner) return { ok: true };
  const res = await fetch(`https://api.resend.com/emails/receiving/${event.data.email_id}`, {
    headers: { authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error("Email body unavailable");
  const mail = Email.parse(await res.json());
  const text = (
    mail.text ||
    (mail.html ?? "")
      .replace(/<(style|script)[\s\S]*?<\/\1>/gi, "")
      .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/[ \t]+/g, " ")
  ).slice(0, 60_000);
  await new Store(db, vault, owner.id).addInbound(
    JSON.stringify({ from: event.data.from, subject: event.data.subject ?? "", text }),
  );
  await notify(owner.id, { title: "An email arrived", body: "Open Owed to add it to a case.", url: "/app" });
  return { ok: true };
}, 60);
