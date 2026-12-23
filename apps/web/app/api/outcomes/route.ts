import { sharedOutcomes } from "@owed/db";
import { app } from "../../../lib/server/app";
import { open } from "../../../lib/server/http";

export const GET = open(async () =>
  Response.json(
    { outcomes: await sharedOutcomes((await app()).db) },
    { headers: { "cache-control": "public, s-maxage=3600" } },
  ),
);
