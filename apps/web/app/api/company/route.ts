import { aboutCompany } from "@owed/search";
import { z } from "zod";
import { open } from "../../../lib/server/http";
import { lawDb } from "../../../lib/server/law";

export const GET = open(async (req) => {
  const name = z.string().trim().min(2).max(80).parse(new URL(req.url).searchParams.get("name"));
  return Response.json(await aboutCompany(await lawDb(), name), {
    headers: { "cache-control": "public, s-maxage=3600" },
  });
}, 40);
