import "server-only";
import { askModel, chooseProviders } from "@owed/ai/models";
import { type Store, takeToken } from "@owed/db";
import type { z } from "zod";
import { app } from "./app";

/** Shared free allowance per day, and one person's fair part of it. */
export const DAILY_ALL = 480,
  DAILY_EACH = 30;
export const modelReady = (own: string | null | undefined) => chooseProviders(process.env, own).length > 0;

export async function ask<T>(
  store: Store,
  purpose: string,
  schema: z.ZodType<T>,
  system: string,
  text: string,
  other = false,
): Promise<T | null> {
  const own = await store.modelKey();
  const providers = chooseProviders(process.env, own, other);
  if (providers.length === 0) return null;
  if (!own) {
    const { db } = await app();
    if (
      !(await takeToken(db, `model:${store.userId}`, DAILY_EACH, 86_400)) ||
      !(await takeToken(db, "model:all", DAILY_ALL, 86_400))
    )
      return null;
  }
  const used: Promise<unknown>[] = [];
  const out = await askModel(providers, schema, system, text, (u) => used.push(store.logModel({ purpose, ...u })));
  await Promise.all(used);
  return out;
}
