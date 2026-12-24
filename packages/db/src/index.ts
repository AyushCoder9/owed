import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { type Action, apply, type Case, type Context, newCase, nextStep, sameEvent } from "@owed/core";
import { and, desc, eq, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { Box, Vault } from "./crypto";
import * as schema from "./schema";

export { Vault } from "./crypto";
export * as schema from "./schema";
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Every workspace sits two folders below the root, so this holds for the app and for the tests. */
const MIGRATIONS = join(process.cwd(), "../../packages/db/migrations");

/** Postgres when a URL is given. Otherwise an in-process database, so nobody needs Docker to start. */
export async function connect(url: string | undefined, dir?: string): Promise<{ db: Db; close: () => Promise<void> }> {
  if (url) {
    const [{ drizzle }, { Pool }] = await Promise.all([
      import("drizzle-orm/node-postgres"),
      import("pg").then((m) => m.default),
    ]);
    // Checks the server certificate in full. Said outright, because the driver plans to loosen what "require" means.
    const address = url.replace("sslmode=require", "sslmode=verify-full");
    const pool = new Pool({
      connectionString: address,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    });
    return { db: drizzle(pool, { schema }) as unknown as Db, close: () => pool.end() };
  }
  const [{ drizzle }, { PGlite }, { migrate }, { vector }] = await Promise.all([
    import("drizzle-orm/pglite"),
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite/migrator"),
    import("@electric-sql/pglite-pgvector"),
  ]);
  if (dir) mkdirSync(dir, { recursive: true });
  const client = new PGlite({ dataDir: dir, extensions: { vector } });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return { db: db as unknown as Db, close: () => client.close() };
}

/** Runs as a role that can only see this user's rows, whatever the query says. */
export function asUser<T>(db: Db, userId: string, run: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
    await tx.execute(sql`set local role owed_app`);
    return run(tx);
  });
}

export class NotFound extends Error {}
export class SecondClaim extends Error {
  constructor(readonly caseId: string) {
    super("A case for this event is already open");
  }
}

/** One person's share of picture backup, and the point where it closes for everyone. The free database holds 1 GB. */
export const BACKUP_EACH = 25_000_000,
  BACKUP_ALL = 400_000_000;

export type Settings = typeof schema.settings.$inferSelect;
export type SavedCase = { case: Case; version: number };

/** Nine in the morning where the user lives, so a reminder never wakes anyone. */
export function morningOf(day: string, timeZone: string): Date {
  const guess = new Date(`${day}T09:00:00Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(guess)
      .map((p) => [p.type, p.value]),
  );
  const shown = Date.parse(
    `${parts.year}-${parts.month}-${parts.day}T${parts.hour === "24" ? "00" : parts.hour}:${parts.minute}:00Z`,
  );
  return new Date(guess.getTime() - (shown - guess.getTime()));
}

/** Everything one user can do with their stored data. */
export class Store {
  constructor(
    private readonly db: Db,
    private readonly vault: Vault,
    readonly userId: string,
  ) {}
  private box: Box | null = null;
  private run = <T>(fn: (tx: Tx) => Promise<T>) => asUser(this.db, this.userId, fn);

  private async load(tx: Tx): Promise<Settings> {
    const [row] = await tx.select().from(schema.settings);
    if (row) return row;
    const token = () => randomBytes(18).toString("base64url").replace(/[-_]/g, "x").toLowerCase();
    await tx
      .insert(schema.settings)
      .values({
        userId: this.userId,
        dataKey: this.vault.newDataKey(this.userId),
        calendarToken: token(),
        inboundToken: token(),
      })
      .onConflictDoNothing();
    const [made] = await tx.select().from(schema.settings);
    return made!;
  }
  private async key(tx: Tx): Promise<Box> {
    this.box ??= this.vault.open(this.userId, (await this.load(tx)).dataKey);
    return this.box;
  }
  settings = () => this.run((tx) => this.load(tx));
  saveSettings = (
    change: Partial<Pick<Settings, "lang" | "timeZone" | "notify" | "shareOutcomes" | "backup" | "country">> & {
      modelKey?: string | null;
    },
  ) =>
    this.run(async (tx) => {
      await this.load(tx);
      const { modelKey, ...rest } = change;
      const sealed = modelKey === undefined ? {} : { modelKey: modelKey ? (await this.key(tx)).seal(modelKey) : null };
      if (Object.keys({ ...rest, ...sealed }).length) await tx.update(schema.settings).set({ ...rest, ...sealed });
      return this.load(tx);
    });
  /** Shares a result only when the user has said yes. One row per person and company, whatever they do. */
  shareOutcome = async (row: { company: string; type: string; paid: boolean; days: number }) => {
    if (!(await this.settings()).shareOutcomes) return;
    const person = this.vault.code(`outcome:${this.userId}:${row.company.toLowerCase()}:${row.type}`);
    await this.db
      .insert(schema.outcomes)
      .values({ ...row, person, month: new Date().toISOString().slice(0, 7) })
      .onConflictDoUpdate({ target: schema.outcomes.person, set: { paid: row.paid, days: row.days } });
  };
  modelKey = () =>
    this.run(async (tx) => {
      const s = await this.load(tx);
      return s.modelKey ? (await this.key(tx)).unseal(s.modelKey) : null;
    });

  list = (): Promise<SavedCase[]> =>
    this.run(async (tx) => {
      const box = await this.key(tx);
      const rows = await tx.select().from(schema.cases).orderBy(desc(schema.cases.updatedAt)).limit(200);
      return rows.map((r) => ({ case: JSON.parse(box.unseal(r.body)) as Case, version: r.version }));
    });
  get = (id: string): Promise<SavedCase> =>
    this.run(async (tx) => {
      const [row] = await tx.select().from(schema.cases).where(eq(schema.cases.id, id));
      if (!row) throw new NotFound();
      return { case: JSON.parse((await this.key(tx)).unseal(row.body)) as Case, version: row.version };
    });

  /** Applies actions once. The row lock makes two tabs take turns instead of overwriting each other. */
  act = (
    id: string | null,
    key: string,
    actions: Action[],
    ctx: Context,
    check?: (after: Case) => void,
  ): Promise<SavedCase> =>
    this.run(async (tx) => {
      const settings = await this.load(tx);
      const box = await this.key(tx);
      const caseId = id ?? `c_${this.vault.code(`${this.userId}:${key}`).replace(/[-_]/g, "x").slice(0, 22)}`;
      const [row] = await tx.select().from(schema.cases).where(eq(schema.cases.id, caseId)).for("update");
      if (id && !row) throw new NotFound();
      const before = row ? (JSON.parse(box.unseal(row.body)) as Case) : newCase(caseId, ctx.today);
      const fresh = await tx
        .insert(schema.requests)
        .values({ userId: this.userId, key })
        .onConflictDoNothing()
        .returning();
      if (fresh.length === 0) return { case: before, version: row?.version ?? 1 };

      const after = actions.reduce((c, a) => apply(c, a, ctx), before);
      check?.(after);
      if (actions.some((a) => a.type === "sent")) {
        const others = await tx.select().from(schema.cases);
        const twin = others
          .filter((o) => o.id !== caseId)
          .map((o) => JSON.parse(box.unseal(o.body)) as Case)
          .find((o) => o.asks.length > 0 && sameEvent(o, after));
        if (twin) throw new SecondClaim(twin.id);
      }
      const version = (row?.version ?? 0) + 1;
      const values = {
        type: after.type,
        state: after.state,
        body: box.seal(JSON.stringify(after)),
        version,
        updatedAt: new Date(ctx.at),
      };
      if (row) await tx.update(schema.cases).set(values).where(eq(schema.cases.id, caseId));
      else await tx.insert(schema.cases).values({ id: caseId, userId: this.userId, ...values });

      const { step, on } = nextStep(after, ctx.today);
      await tx.delete(schema.jobs).where(and(eq(schema.jobs.caseId, caseId), eq(schema.jobs.status, "waiting")));
      if (step === "wait" && on) {
        const day = new Date(Date.parse(`${on}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
        await tx
          .insert(schema.jobs)
          .values({
            id: randomUUID(),
            userId: this.userId,
            caseId,
            kind: "answer-late",
            dueOn: day,
            runAt: morningOf(day, settings.timeZone),
          })
          .onConflictDoNothing();
      }
      await this.log(tx, actions.map((a) => a.type).join(", "), caseId);
      return { case: after, version };
    });
  private log = (tx: Tx, action: string, detail?: string) =>
    tx.insert(schema.audit).values({ id: randomUUID(), userId: this.userId, action, detail });

  remove = (id: string) =>
    this.run(async (tx) => {
      const gone = await tx.delete(schema.cases).where(eq(schema.cases.id, id)).returning({ id: schema.cases.id });
      if (gone.length === 0) throw new NotFound();
      await this.log(tx, "delete-case");
    });

  /** Keeps one page picture, encrypted. Returns false when this user or the whole service is at its limit. */
  saveBackup = (docId: string, page: number, caseId: string, raw: Buffer): Promise<boolean> =>
    this.run(async (tx) => {
      const [own] = await tx
        .select({ n: sql<number>`coalesce(sum(octet_length(${schema.backups.body})), 0)::int` })
        .from(schema.backups);
      const all = (await tx.execute(sql`select pg_total_relation_size('backups')::float8 as n`)) as unknown as {
        rows: { n: number }[];
      };
      if ((own?.n ?? 0) + raw.length > BACKUP_EACH || (all.rows[0]?.n ?? 0) > BACKUP_ALL) return false;
      const [mine] = await tx.select({ id: schema.cases.id }).from(schema.cases).where(eq(schema.cases.id, caseId));
      if (!mine) throw new NotFound();
      const body = (await this.key(tx)).sealBytes(raw, `${docId}:${page}`);
      await tx.insert(schema.backups).values({ userId: this.userId, docId, page, caseId, body }).onConflictDoNothing();
      return true;
    });
  loadBackup = (docId: string, page: number): Promise<Buffer | null> =>
    this.run(async (tx) => {
      const b = schema.backups;
      const [row] = await tx
        .select()
        .from(b)
        .where(and(eq(b.docId, docId), eq(b.page, page)));
      return row ? (await this.key(tx)).unsealBytes(row.body, `${docId}:${page}`) : null;
    });
  backups = () =>
    this.run((tx) =>
      tx
        .select({
          docId: schema.backups.docId,
          page: schema.backups.page,
          bytes: sql<number>`octet_length(${schema.backups.body})::int`,
        })
        .from(schema.backups)
        .orderBy(schema.backups.docId, schema.backups.page),
    );
  dropBackups = () => this.run((tx) => tx.delete(schema.backups));

  addInbound = (text: string) =>
    this.run(async (tx) => {
      await tx
        .insert(schema.inbound)
        .values({ id: randomUUID(), userId: this.userId, body: (await this.key(tx)).seal(text) });
    });
  inbox = () =>
    this.run(async (tx) => {
      const box = await this.key(tx);
      return (await tx.select().from(schema.inbound).orderBy(desc(schema.inbound.createdAt)).limit(20)).map((r) => ({
        id: r.id,
        at: r.createdAt.toISOString(),
        ...(JSON.parse(box.unseal(r.body)) as { from: string; subject: string; text: string }),
      }));
    });
  clearInbound = (id: string) => this.run((tx) => tx.delete(schema.inbound).where(eq(schema.inbound.id, id)));

  addPush = (p: { endpoint: string; p256dh: string; auth: string }) =>
    this.run((tx) =>
      tx
        .insert(schema.pushTargets)
        .values({ ...p, userId: this.userId })
        .onConflictDoNothing(),
    );
  saveInvoice = (row: { id: string; caseId: string; status: string; link: string | null }) =>
    this.run((tx) =>
      tx
        .insert(schema.invoices)
        .values({ ...row, userId: this.userId })
        .onConflictDoUpdate({ target: schema.invoices.id, set: { status: row.status } }),
    );
  invoices = () => this.run((tx) => tx.select().from(schema.invoices));
  logModel = (row: Omit<typeof schema.modelCalls.$inferInsert, "id" | "userId">) =>
    this.run((tx) => tx.insert(schema.modelCalls).values({ ...row, id: randomUUID(), userId: this.userId }));
  usageToday = () =>
    this.run(async (tx) => {
      const [r] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(schema.modelCalls)
        .where(sql`${schema.modelCalls.createdAt} > now() - interval '1 day'`);
      return r?.n ?? 0;
    });

  /** Everything we hold, in one readable file. */
  export = async () => {
    const [settings, cases, inbox] = [await this.settings(), await this.list(), await this.inbox()];
    const log = await this.run(async (tx) => {
      await this.log(tx, "export");
      return tx.select().from(schema.audit).orderBy(desc(schema.audit.createdAt)).limit(1000);
    });
    const { dataKey: _, modelKey, ...rest } = settings;
    return {
      exportedAt: new Date().toISOString(),
      settings: { ...rest, hasModelKey: modelKey !== null },
      cases: cases.map((c) => c.case),
      inbox,
      invoices: await this.invoices(),
      backedUpPages: await this.backups(),
      accessLog: log.map(({ action, detail, createdAt }) => ({ action, detail, at: createdAt })),
    };
  };

  /** Used when a guest signs in: their cases are re-encrypted for the new account. */
  async moveTo(target: Store) {
    for (const saved of (await this.list()).reverse()) {
      const c = saved.case;
      const id = await target.adopt(c, saved.version);
      for (const doc of c.docs)
        for (let page = 0; ; page++) {
          const raw = await this.loadBackup(doc.id, page);
          if (!raw) break;
          await target.saveBackup(doc.id, page, id, raw);
        }
    }
    const { backup, country } = await this.settings();
    if (backup || country)
      await target.saveSettings({ ...(backup ? { backup } : {}), ...(country ? { country } : {}) });
  }
  private adopt = (c: Case, version: number) =>
    this.run(async (tx) => {
      const id = `c_${this.vault.code(`${this.userId}:${c.id}`).replace(/[-_]/g, "x").slice(0, 22)}`;
      const moved = { ...c, id };
      await tx
        .insert(schema.cases)
        .values({
          id,
          userId: this.userId,
          type: c.type,
          state: c.state,
          version,
          body: (await this.key(tx)).seal(JSON.stringify(moved)),
        })
        .onConflictDoNothing();
      const ask = c.asks.at(-1);
      if (ask && (c.state === "sent" || c.state === "escalated")) {
        const day = new Date(Date.parse(`${ask.due}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
        await tx
          .insert(schema.jobs)
          .values({
            id: randomUUID(),
            userId: this.userId,
            caseId: id,
            kind: "answer-late",
            dueOn: day,
            runAt: morningOf(day, (await this.load(tx)).timeZone),
          })
          .onConflictDoNothing();
      }
      return id;
    });
}

export const MIN_PEOPLE = 20;
/** Groups smaller than the minimum never leave the database. */
export async function sharedOutcomes(db: Db) {
  const o = schema.outcomes;
  return db
    .select({
      company: o.company,
      type: o.type,
      people: sql<number>`count(*)::int`,
      paid: sql<number>`count(*) filter (where ${o.paid})::int`,
      days: sql<number>`coalesce(percentile_cont(0.5) within group (order by ${o.days}) filter (where ${o.paid}), 0)::int`,
    })
    .from(o)
    .groupBy(o.company, o.type)
    .having(sql`count(*) >= ${MIN_PEOPLE}`)
    .limit(200);
}

/** Removes a user and everything tied to them, then looks for leftovers. */
export async function eraseUser(db: Db, userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(schema.user).where(eq(schema.user.id, userId));
    for (const table of schema.PRIVATE_TABLES) {
      const left = await tx.execute(sql`select 1 from ${sql.identifier(table)} where user_id = ${userId} limit 1`);
      if ((left as unknown as { rows: unknown[] }).rows.length) throw new Error(`Data left behind in ${table}`);
    }
  });
}

/** Counts a request. Returns false once the limit for this window is used up. */
export async function takeToken(db: Db, key: string, max: number, seconds: number): Promise<boolean> {
  const l = schema.limits;
  const [row] = await db
    .insert(l)
    .values({ key, count: 1, resetsAt: sql`now() + make_interval(secs => ${seconds})` })
    .onConflictDoUpdate({
      target: l.key,
      set: {
        count: sql`case when ${l.resetsAt} < now() then 1 else ${l.count} + 1 end`,
        resetsAt: sql`case when ${l.resetsAt} < now() then excluded.resets_at else ${l.resetsAt} end`,
      },
    })
    .returning({ count: l.count });
  return (row?.count ?? 1) <= max;
}

export type Job = typeof schema.jobs.$inferSelect;
/** Claims due jobs so that two workers never run the same one. */
export async function runDueJobs(
  db: Db,
  handle: (job: Job) => Promise<void>,
  now = new Date(),
  limit = 50,
): Promise<{ done: number; failed: number }> {
  const j = schema.jobs;
  const claimed = await db.transaction(async (tx) => {
    const due = await tx
      .select()
      .from(j)
      .where(and(eq(j.status, "waiting"), sql`${j.runAt} <= ${now.toISOString()}::timestamptz`))
      .orderBy(j.runAt)
      .limit(limit)
      .for("update", { skipLocked: true });
    // Pushing the time forward is the claim. If this worker dies, the job comes due again by itself.
    for (const job of due)
      await tx
        .update(j)
        .set({ attempts: job.attempts + 1, runAt: new Date(now.getTime() + 60_000 * 5 * 2 ** job.attempts) })
        .where(eq(j.id, job.id));
    return due;
  });
  let failed = 0;
  for (const job of claimed) {
    try {
      await handle(job);
      await db.update(j).set({ status: "done" }).where(eq(j.id, job.id));
    } catch (e) {
      failed++;
      await db
        .update(j)
        .set({ lastError: String(e).slice(0, 300), ...(job.attempts + 1 >= 5 ? { status: "parked" } : {}) })
        .where(eq(j.id, job.id));
    }
  }
  return { done: claimed.length - failed, failed };
}
