import { z } from "zod";
import { forUser, Refusal } from "../../../../../lib/server/http";

type P = { docId: string; page: string };
const Place = z.object({ docId: z.string().regex(/^[\w-]{3,80}$/), page: z.coerce.number().int().min(0).max(20) });
const MAX = 4_000_000;

export const PUT = forUser<P>(async ({ req, store, params }) => {
  const { docId, page } = Place.parse(params);
  const caseId = z.string().min(1).max(80).parse(new URL(req.url).searchParams.get("case"));
  if (!(await store.settings()).backup)
    throw new Refusal(409, "backup-off", "Backup is off.", "Turn it on in Settings first.");
  if (Number(req.headers.get("content-length") ?? 0) > MAX)
    throw new Refusal(413, "too-big", "That page is too big to back up.", "It stays on this device.");
  const raw = Buffer.from(await req.arrayBuffer());
  // The browser always sends the JPEG it made itself, so anything else didn't come from our page.
  if (raw.length > MAX || raw.length < 4 || raw.readUInt16BE(0) !== 0xffd8)
    throw new Refusal(400, "bad-page", "That isn't a page picture.", "It stays on this device.");
  if (!(await store.saveBackup(docId, page, caseId, raw)))
    throw new Refusal(507, "backup-full", "Backup is full.", "New pages stay on this device only.");
  return { ok: true };
}, 60);

export const GET = forUser<P>(async ({ store, params }) => {
  const { docId, page } = Place.parse(params);
  const raw = await store.loadBackup(docId, page);
  if (!raw) throw new Refusal(404, "no-page", "There's no copy of that page.", "Look on the device you added it from.");
  return new Response(new Uint8Array(raw), {
    headers: { "content-type": "image/jpeg", "cache-control": "private, no-store" },
  });
}, 120);
