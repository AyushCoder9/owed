import {
  bigint,
  boolean,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const at = (name: string) => timestamp(name, { withTimezone: true });
const created = () => at("created_at").notNull().defaultNow();

// Accounts. Names and columns are the ones Better Auth expects.
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  isAnonymous: boolean("is_anonymous").default(false),
  createdAt: created(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});
export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: at("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: created(),
    updatedAt: at("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user").on(t.userId)],
);
export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: at("access_token_expires_at"),
    refreshTokenExpiresAt: at("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: created(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [index("account_user").on(t.userId)],
);
export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: at("expires_at").notNull(),
    createdAt: created(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [index("verification_identifier").on(t.identifier)],
);
export const passkey = pgTable(
  "passkey",
  {
    id: text("id").primaryKey(),
    name: text("name"),
    publicKey: text("public_key").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    credentialID: text("credential_id").notNull(),
    counter: integer("counter").notNull(),
    deviceType: text("device_type").notNull(),
    backedUp: boolean("backed_up").notNull(),
    transports: text("transports"),
    createdAt: created(),
    aaguid: text("aaguid"),
  },
  (t) => [index("passkey_user").on(t.userId), index("passkey_credential").on(t.credentialID)],
);
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

const owner = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

export const settings = pgTable("settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  /** The user's data key, wrapped by the master key. Losing this row makes their data unreadable. */
  dataKey: text("data_key").notNull(),
  lang: text("lang").notNull().default("en"),
  timeZone: text("time_zone").notNull().default("UTC"),
  notify: boolean("notify").notNull().default(true),
  shareOutcomes: boolean("share_outcomes").notNull().default(false),
  modelKey: text("model_key"),
  calendarToken: text("calendar_token").notNull().unique(),
  inboundToken: text("inbound_token").notNull().unique(),
  createdAt: created(),
});

/**
 * A case is saved whole, encrypted, and changed only by replaying actions through the case machine.
 * The few plain columns are what the server needs to list, schedule and count.
 */
export const cases = pgTable(
  "cases",
  {
    id: text("id").primaryKey(),
    userId: owner(),
    type: text("type"),
    state: text("state").notNull(),
    version: integer("version").notNull().default(1),
    body: text("body").notNull(),
    createdAt: created(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [index("cases_user").on(t.userId, t.updatedAt)],
);
/** A repeated request finds its key here and is not applied twice. */
export const requests = pgTable(
  "requests",
  { userId: owner(), key: text("key").notNull(), createdAt: created() },
  (t) => [primaryKey({ columns: [t.userId, t.key] })],
);

export const jobs = pgTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    userId: owner(),
    caseId: text("case_id")
      .notNull()
      .references(() => cases.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    dueOn: date("due_on").notNull(),
    runAt: at("run_at").notNull(),
    status: text("status").notNull().default("waiting"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    createdAt: created(),
  },
  (t) => [uniqueIndex("jobs_once").on(t.caseId, t.kind, t.dueOn), index("jobs_due").on(t.status, t.runAt)],
);
export const pushTargets = pgTable(
  "push_targets",
  {
    endpoint: text("endpoint").primaryKey(),
    userId: owner(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: created(),
  },
  (t) => [index("push_user").on(t.userId)],
);
export const inbound = pgTable(
  "inbound",
  { id: text("id").primaryKey(), userId: owner(), body: text("body").notNull(), createdAt: created() },
  (t) => [index("inbound_user").on(t.userId)],
);
export const invoices = pgTable(
  "invoices",
  {
    id: text("id").primaryKey(),
    userId: owner(),
    caseId: text("case_id")
      .notNull()
      .references(() => cases.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    link: text("link"),
    createdAt: created(),
  },
  (t) => [index("invoices_user").on(t.userId)],
);
export const audit = pgTable(
  "audit",
  {
    id: text("id").primaryKey(),
    userId: owner(),
    action: text("action").notNull(),
    detail: text("detail"),
    createdAt: created(),
  },
  (t) => [index("audit_user").on(t.userId, t.createdAt)],
);
export const modelCalls = pgTable(
  "model_calls",
  {
    id: text("id").primaryKey(),
    userId: owner(),
    provider: text("provider").notNull(),
    purpose: text("purpose").notNull(),
    tokensIn: integer("tokens_in").notNull().default(0),
    tokensOut: integer("tokens_out").notNull().default(0),
    ms: integer("ms").notNull(),
    ok: boolean("ok").notNull(),
    createdAt: created(),
  },
  (t) => [index("model_calls_day").on(t.createdAt), index("model_calls_user").on(t.userId, t.createdAt)],
);

// Shared. None of these can be traced back to a person.
/** `person` is a one-way code that differs per company, so two rows can't be linked to one user. */
export const outcomes = pgTable(
  "outcomes",
  {
    person: text("person").primaryKey(),
    company: text("company").notNull(),
    type: text("type").notNull(),
    paid: boolean("paid").notNull(),
    days: integer("days").notNull(),
    month: text("month").notNull(),
  },
  (t) => [index("outcomes_group").on(t.company, t.type)],
);
export const sourceChecks = pgTable("source_checks", {
  source: text("source").primaryKey(),
  status: text("status").notNull(),
  hash: text("hash"),
  checkedAt: at("checked_at").notNull(),
  changedAt: at("changed_at"),
});
export const feedback = pgTable("feedback", {
  id: text("id").primaryKey(),
  text: text("text").notNull(),
  page: text("page"),
  createdAt: created(),
});
export const limits = pgTable("limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetsAt: at("resets_at").notNull(),
});

export const PRIVATE_TABLES = [
  "settings",
  "cases",
  "requests",
  "jobs",
  "push_targets",
  "inbound",
  "invoices",
  "audit",
  "model_calls",
] as const;
