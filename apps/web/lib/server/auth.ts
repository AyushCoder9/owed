import "server-only";
import { passkey } from "@better-auth/passkey";
import { type Db, eraseUser, Store, schema, type Vault } from "@owed/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { anonymous } from "better-auth/plugins";

export function makeAuth(db: Db, vault: Vault, secret: string, site: string, hosted: boolean) {
  const google =
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET }
      : null;
  return betterAuth({
    appName: "Owed",
    baseURL: site,
    secret,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: { enabled: true, minPasswordLength: 10, autoSignIn: true },
    ...(google ? { socialProviders: { google } } : {}),
    session: { expiresIn: 60 * 60 * 24 * 60, updateAge: 60 * 60 * 24 },
    advanced: {
      useSecureCookies: hosted,
      ipAddress: { ipAddressHeaders: ["x-vercel-forwarded-for", "x-forwarded-for"] },
    },
    // Counted per network address. A campus or a mobile carrier can share one, so these allow a crowd.
    rateLimit: {
      enabled: hosted,
      storage: "database",
      modelName: "rateLimit",
      window: 60,
      max: 300,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 600, max: 40 },
        "/sign-in/anonymous": { window: 600, max: 150 },
      },
    },
    plugins: [
      anonymous({
        emailDomainName: "guest.owed.invalid",
        disableDeleteAnonymousUser: true,
        // A guest's cases follow them into the account they create or sign in to.
        onLinkAccount: async ({ anonymousUser, newUser }) => {
          await new Store(db, vault, anonymousUser.user.id).moveTo(new Store(db, vault, newUser.user.id));
          await eraseUser(db, anonymousUser.user.id);
        },
      }),
      passkey({ rpName: "Owed", rpID: new URL(site).hostname, origin: site }),
      nextCookies(),
    ],
  });
}
