import { IMPROVE } from "@owed/ai/models";
import { z } from "zod";
import { forUser, readJson } from "../../../lib/server/http";
import { ask } from "../../../lib/server/model";

const Body = z.object({ text: z.string().min(1).max(4000) });
export const POST = forUser(async ({ req, store }) => {
  const { text } = await readJson(req, Body);
  const out = await ask(store, "letter", IMPROVE.schema, IMPROVE.system, text);
  // Every figure must already be in the original, or we keep the original.
  const figures = (s: string): string[] => s.match(/\d[\d.,]*/g) ?? [];
  const safe = out && figures(out.text).every((n) => figures(text).includes(n)) && !/[“”"]/.test(out.text);
  return { text: safe ? out.text : null };
}, 20);
