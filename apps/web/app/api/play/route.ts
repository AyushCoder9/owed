import { PLAY, sameFacts } from "@owed/ai/models";
import { redact } from "@owed/core";
import { z } from "zod";
import { forUser, readJson } from "../../../lib/server/http";
import { ask } from "../../../lib/server/model";

const Body = z.object({ line: z.string().min(1).max(600), said: z.string().max(2000) });
/** Rewords the practice company's next line. The script still decides what is being tested. */
export const POST = forUser(async ({ req, store }) => {
  const { line, said } = await readJson(req, Body);
  const input = `The agent's next line:\n${line}\n\nThe customer just wrote:\n${redact(said).text}`;
  const out = await ask(store, "practice", PLAY.schema, PLAY.system, input, true);
  return { text: out && sameFacts(line, out.text) ? out.text : null };
}, 20);
