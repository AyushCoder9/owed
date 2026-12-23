import { randomUUID } from "node:crypto";
import { redact } from "@owed/core";
import { schema } from "@owed/db";
import { z } from "zod";
import { app } from "../../../lib/server/app";
import { open, readJson } from "../../../lib/server/http";

const Body = z.object({ text: z.string().trim().min(3).max(2000), page: z.string().max(200).optional() });
export const POST = open(async (req) => {
  const { text, page } = await readJson(req, Body);
  await (await app()).db.insert(schema.feedback).values({ id: randomUUID(), text: redact(text).text, page });
  return { ok: true };
}, 5);
