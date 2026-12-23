import { groundFacts, READ } from "@owed/ai/models";
import { CASE_TYPES, type CaseType, redact } from "@owed/core";
import { z } from "zod";
import { forUser, readJson } from "../../../lib/server/http";
import { ask } from "../../../lib/server/model";

const Body = z.object({
  text: z.string().min(1).max(12_000),
  type: z.enum(Object.keys(CASE_TYPES) as [CaseType, ...CaseType[]]),
});
export const POST = forUser(async ({ req, store }) => {
  const { text, type } = await readJson(req, Body);
  // The browser masks personal details first. Doing it again costs nothing and covers a modified client.
  const safe = redact(text).text;
  const out = await ask(store, "read", READ.schema, READ.system(type), safe);
  return { facts: out ? groundFacts(safe, out.facts, type) : [] };
}, 20);
