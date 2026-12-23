import "server-only";
import { connect, type Db, Store, Vault } from "@owed/db";
import { headers } from "next/headers";
import { cache } from "react";
import { makeAuth } from "./auth";

/** Fixed development keys, so a fresh clone runs with no setup. Production refuses to start without real ones. */
const DEV: Record<string, string> = {
  OWED_MASTER_KEY: Buffer.alloc(32, 7).toString("base64"),
  BETTER_AUTH_SECRET: "development-only-secret-development-only",
  CRON_SECRET: "development-only",
};
const hosted = Boolean(process.env.VERCEL);
export function secret(name: "OWED_MASTER_KEY" | "BETTER_AUTH_SECRET" | "CRON_SECRET"): string {
  const value = process.env[name] ?? (hosted ? undefined : DEV[name]);
  if (!value) throw new Error(`${name} is not set`);
  return value;
}
export const SITE =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

type App = { db: Db; vault: Vault; auth: ReturnType<typeof makeAuth> };
const holder = globalThis as { __owed?: Promise<App> };
/** One connection pool per server, kept through hot reloads. */
export function app(): Promise<App> {
  holder.__owed ??= (async () => {
    // A local run uses the in-process database unless it is told to use a real one.
    const url = hosted || process.env.USE_REMOTE_DB ? process.env.DATABASE_URL : undefined;
    if (hosted && !url) throw new Error("DATABASE_URL is not set");
    const { db } = await connect(url, process.env.OWED_DATA_DIR ?? ".data/pg");
    const vault = new Vault(secret("OWED_MASTER_KEY"));
    return { db, vault, auth: makeAuth(db, vault, secret("BETTER_AUTH_SECRET"), SITE, hosted) };
  })().catch((e) => {
    holder.__owed = undefined;
    throw e;
  });
  return holder.__owed;
}

export const currentUser = cache(async () => {
  const { auth } = await app();
  return (await auth.api.getSession({ headers: await headers() }))?.user ?? null;
});
export async function storeFor(userId: string) {
  const { db, vault } = await app();
  return new Store(db, vault, userId);
}
export const isAdmin = (email: string | undefined, verified: boolean | undefined) =>
  Boolean(
    email &&
      verified &&
      (process.env.ADMIN_EMAILS ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .includes(email),
  );
