import { transcribe } from "@owed/ai/models";
import { forUser, Refusal } from "../../../lib/server/http";

export const maxDuration = 60;
export const POST = forUser(async ({ req, store }) => {
  const key = (await store.modelKey()) ?? process.env.GROQ_API_KEY;
  if (!key) throw new Refusal(503, "no-voice", "Voice notes aren't switched on yet.", "Type what happened instead.");
  const file = (await req.formData()).get("file");
  if (!(file instanceof File) || file.size > 4_000_000 || !/^(audio|video)\//.test(file.type))
    throw new Refusal(400, "bad-audio", "We can't read that recording.", "Use a voice note under 4 MB.");
  const start = Date.now();
  const text = await transcribe(key, file);
  await store.logModel({ provider: "groq", purpose: "voice", ms: Date.now() - start, ok: text !== null });
  if (text === null)
    throw new Refusal(
      502,
      "no-voice",
      "The recording couldn't be turned into text.",
      "Try again, or type what happened.",
    );
  return { text };
}, 6);
