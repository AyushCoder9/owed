import { z } from "zod";
import { forUser, readJson } from "../../../lib/server/http";

/** Only real push services, so this can't be used to make our server call an arbitrary address. */
const HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /\.push\.apple\.com$/,
  /\.notify\.windows\.com$/,
];
const Body = z.object({
  endpoint: z
    .url()
    .max(1000)
    .refine((u) => {
      const { protocol, hostname } = new URL(u);
      return protocol === "https:" && HOSTS.some((h) => h.test(hostname));
    }),
  keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
});
export const POST = forUser(async ({ req, store }) => {
  const { endpoint, keys } = await readJson(req, Body);
  await store.addPush({ endpoint, ...keys });
  return { ok: true };
});
