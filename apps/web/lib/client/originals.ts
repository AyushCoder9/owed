import { createStore, del, get, set } from "idb-keyval";

/** Original files and page pictures. They live in this browser and are never uploaded. */
export type Original = { file: Blob; pages: Blob[] };
const store = () => createStore("owed-originals", "files");
export const saveOriginal = (id: string, o: Original) => set(id, o, store()).catch(() => {});
export const loadOriginal = (id: string): Promise<Original | undefined> => get<Original>(id, store()).catch(() => undefined);
export const dropOriginal = (id: string) => del(id, store()).catch(() => {});
export const dropAll = () => new Promise<void>((done) => { const r = indexedDB.deleteDatabase("owed-originals"); r.onsuccess = r.onerror = r.onblocked = () => done(); });
