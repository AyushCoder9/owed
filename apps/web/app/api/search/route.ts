import { isDay } from "@owed/core";
import { search } from "@owed/search";
import { z } from "zod";
import { open } from "../../../lib/server/http";
import { lawDb } from "../../../lib/server/law";

const Query = z.object({
  q: z.string().trim().min(2).max(300),
  place: z.enum(["IN", "EU", "US", "company"]).optional(),
  on: z.string().refine(isDay).optional(),
});
/** Searches the official texts we hold. It takes no account and keeps nothing. */
export const GET = open(async (req) => {
  const ask = Query.parse(Object.fromEntries(new URL(req.url).searchParams));
  return Response.json(
    { hits: await search(await lawDb(), { ...ask, limit: 5 }) },
    { headers: { "cache-control": "public, s-maxage=3600" } },
  );
}, 40);
