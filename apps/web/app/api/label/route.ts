import { LABEL } from "@owed/ai/models";
import { redact } from "@owed/core";
import { z } from "zod";
import { forUser, readJson } from "../../../lib/server/http";
import { ask } from "../../../lib/server/model";

/** Asked only when the checker in the browser isn't sure. */
export const POST = forUser(async ({ req, store }) => {
  const { text } = await readJson(req, z.object({ text: z.string().min(1).max(8000) }));
  return { read: await ask(store, "reply", LABEL.schema, LABEL.system, redact(text).text) };
}, 20);
