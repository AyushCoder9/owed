import { z } from "zod";
import { forUser, readJson } from "../../../lib/server/http";

export const GET = forUser(async ({ store }) => ({ inbox: await store.inbox() }));
export const DELETE = forUser(async ({ req, store }) => {
  await store.clearInbound((await readJson(req, z.object({ id: z.string().max(80) }))).id);
  return { ok: true };
});
