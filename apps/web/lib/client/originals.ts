import { createStore, del, get, set } from "idb-keyval";

/** Page pictures of each document. They live in this browser and are never uploaded. */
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
export const dropOriginal = (id: string) => del(id, store()).catch(() => {});
export const dropAll = () =>
  new Promise<void>((done) => {
    const r = indexedDB.deleteDatabase("owed-originals");
    r.onsuccess = r.onerror = r.onblocked = () => done();
  });
