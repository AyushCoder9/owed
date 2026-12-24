import { eraseUser, schema } from "@owed/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { app } from "../../../lib/server/app";
import { features } from "../../../lib/server/features";
import { forUser, readJson } from "../../../lib/server/http";
import { DAILY_EACH } from "../../../lib/server/model";

const view = async ({ store, user }: Parameters<Parameters<typeof forUser>[0]>[0]) => {
  const { dataKey: _, modelKey, userId: __, ...settings } = await store.settings();
  return {
    name: user.isAnonymous ? "" : user.name,
    email: user.isAnonymous || user.email.endsWith(".invalid") ? null : user.email,
    guest: Boolean(user.isAnonymous),
    settings: { ...settings, hasModelKey: modelKey !== null },
    used: await store.usageToday(),
    allowance: DAILY_EACH,
    features: features(),
  };
};
export const GET = forUser(view);

const Change = z
  .object({
    lang: z.enum(["en", "hi"]).optional(),
    notify: z.boolean().optional(),
    shareOutcomes: z.boolean().optional(),
    backup: z.boolean().optional(),
    country: z.enum(["IN", "EU", "US", "other"]).nullable().optional(),
    modelKey: z
      .string()
      .regex(/^gsk_[A-Za-z0-9]{20,200}$/)
      .nullable()
      .optional(),
  })
  .strict();
export const PATCH = forUser(async (x) => {
  const change = await readJson(x.req, Change);
  await x.store.saveSettings(change);
  // Turning backup off erases the copies. Leaving them behind would not be what the switch says.
  if (change.backup === false) await x.store.dropBackups();
  return view(x);
});

/** A guest who has added a passkey has a way back in, so they are no longer a guest. */
export const PUT = forUser(async (x) => {
  const { name } = await readJson(x.req, z.object({ name: z.string().trim().min(1).max(80) }));
  const { db } = await app();
  const keys = await db
    .select({ id: schema.passkey.id })
    .from(schema.passkey)
    .where(eq(schema.passkey.userId, x.user.id))
    .limit(1);
  if (keys.length) await db.update(schema.user).set({ isAnonymous: false, name }).where(eq(schema.user.id, x.user.id));
  return { ok: keys.length > 0 };
});
export const DELETE = forUser(async ({ user }) => {
  await eraseUser((await app()).db, user.id);
  return { ok: true };
});
