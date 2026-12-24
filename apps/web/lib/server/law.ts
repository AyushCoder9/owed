import "server-only";
import { ensureIndex } from "@owed/search";
import { app } from "./app";

let ready: Promise<boolean> | undefined;
/** The index is checked once per server, and rewritten only after a deploy that changed the law we hold. */
export async function lawDb() {
  const { db } = await app();
  ready ??= ensureIndex(db).catch((e) => {
    ready = undefined;
    throw e;
  });
  await ready;
  return db;
}
