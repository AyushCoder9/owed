import { forUser } from "../../../lib/server/http";

export const GET = forUser(
  async ({ store }) =>
    new Response(JSON.stringify(await store.export(), null, 2), {
      headers: {
        "content-type": "application/json",
        "content-disposition": 'attachment; filename="owed-export.json"',
        "cache-control": "no-store",
      },
    }),
  10,
);
