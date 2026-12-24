import { createStore, del, get, set } from "idb-keyval";

/** Page pictures of each document. They live in this browser. A copy is uploaded only if the user turns backup on. */
type Stored = { type: string; bytes: ArrayBuffer }[];
const store = () => createStore("owed-originals", "files");
// Kept as bytes, because Safari refuses to store files in a private window.
export async function saveOriginal(id: string, pages: Blob[]) {
  try {
    await set(id, await Promise.all(pages.map(async (p) => ({ type: p.type, bytes: await p.arrayBuffer() }))), store());
  } catch {
    /* Storage is off or full. The case works without pictures. */
  }
}
export const loadOriginal = async (id: string): Promise<Blob[]> =>
  ((await get<Stored>(id, store()).catch(() => undefined)) ?? []).map((p) => new Blob([p.bytes], { type: p.type }));

/** Sends each page to the user's encrypted backup. Returns false if any page was refused. */
export async function backUp(docId: string, caseId: string, pages: Blob[]): Promise<boolean> {
  for (const [page, body] of pages.entries()) {
    const res = await fetch(`/api/backup/${docId}/${page}?case=${encodeURIComponent(caseId)}`, {
      method: "PUT",
      headers: { "content-type": "image/jpeg" },
      body,
    }).catch(() => null);
    if (!res?.ok) return false;
  }
  return true;
}
/** Fetches backed-up pages onto a device that doesn't have them. */
export async function restore(docId: string): Promise<Blob[]> {
  const pages: Blob[] = [];
  for (let page = 0; page < 20; page++) {
    const res = await fetch(`/api/backup/${docId}/${page}`).catch(() => null);
    if (!res?.ok) break;
    pages.push(await res.blob());
  }
  if (pages.length) await saveOriginal(docId, pages);
  return pages;
}
export const dropOriginal = (id: string) => del(id, store()).catch(() => {});
export const dropAll = () =>
  new Promise<void>((done) => {
    const r = indexedDB.deleteDatabase("owed-originals");
    r.onsuccess = r.onerror = r.onblocked = () => done();
  });
