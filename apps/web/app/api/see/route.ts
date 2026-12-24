import { seePage } from "@owed/ai/models";
import { takeToken } from "@owed/db";
import { app } from "../../../lib/server/app";
import { forUser, Refusal } from "../../../lib/server/http";

export const maxDuration = 60;
/** Reads one page picture with a model. The browser asks the user first, because the picture can't be masked. */
export const POST = forUser(async ({ req, store }) => {
  const own = await store.modelKey();
  const key = own ?? process.env.GROQ_API_KEY;
  if (!key) throw new Refusal(503, "no-eyes", "Online reading isn't switched on.", "Type what the page says.");
  const file = (await req.formData()).get("file");
  if (!(file instanceof File) || file.size > 3_000_000 || file.type !== "image/jpeg")
    throw new Refusal(400, "bad-page", "We can't read that picture.", "Take a new photo of it.");
  if (!own && !(await takeToken((await app()).db, `see:${store.userId}`, 10, 86_400)))
    throw new Refusal(429, "used-up", "That's today's online reading used up.", "Type what the page says instead.");
  const start = Date.now();
  const text = await seePage(key, Buffer.from(await file.arrayBuffer()).toString("base64"));
  await store.logModel({ provider: "groq", purpose: "see", ms: Date.now() - start, ok: text !== null });
  if (!text) throw new Refusal(502, "no-eyes", "The page couldn't be read.", "Type what it says instead.");
  return { text };
}, 10);
