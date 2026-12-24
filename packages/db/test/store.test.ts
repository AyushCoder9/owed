import { randomBytes } from "node:crypto";
import { type Action, eur } from "@owed/core";
import { RULES } from "@owed/rules";
import { docFrom, SAMPLES } from "@owed/samples";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  asUser,
  BACKUP_EACH,
  connect,
  type Db,
  eraseUser,
  morningOf,
  NotFound,
  runDueJobs,
  SecondClaim,
  Store,
  schema,
  takeToken,
  Vault,
} from "../src";

const vault = new Vault(randomBytes(32).toString("base64"));
let db: Db, close: () => Promise<void>;
const s = SAMPLES.find((x) => x.id === "refund")!;
const ctx = (today = s.today) => ({ today, at: `${today}T09:00:00.000Z`, rules: RULES });
const filled: Action[] = [
  docFrom(s.docs[0]!, "", "refund"),
  ...Object.entries(s.answers).map(([key, value]) => ({ type: "set-fact", key, value }) as Action),
];
const send: Action[] = [{ type: "approve" }, { type: "sent", channel: "email", text: "letter" }];
const store = async (id: string) => {
  await db
    .insert(schema.user)
    .values({ id, name: id, email: `${id}@example.test` })
    .onConflictDoNothing();
  return new Store(db, vault, id);
};
const count = async (table: string, id: string) =>
  (
    (await db.execute(
      sql`select count(*)::int as n from ${sql.identifier(table)} where user_id = ${id}`,
    )) as unknown as { rows: { n: number }[] }
  ).rows[0]!.n;

beforeAll(async () => {
  ({ db, close } = await connect(undefined));
});
afterAll(() => close());

describe("saving", () => {
  it("keeps a case through a save and a read", async () => {
    const a = await store("ann");
    const saved = await a.act(null, "k1", filled, ctx());
    expect(saved.case.decision?.total).toEqual([eur(129)]);
    expect((await a.get(saved.case.id)).case).toEqual(saved.case);
  });
  it("does not repeat a repeated request", async () => {
    const a = await store("bob");
    const first = await a.act(null, "same", filled, ctx());
    const again = await a.act(null, "same", filled, ctx());
    expect([again.case.id, again.version, (await a.list()).length]).toEqual([first.case.id, 1, 1]);
  });
  it("saves nothing when any action is refused", async () => {
    const a = await store("cat");
    const { case: c } = await a.act(null, "k", filled, ctx());
    await expect(a.act(c.id, "bad", [{ type: "approve" }, { type: "escalate" }], ctx())).rejects.toThrow();
    expect((await a.get(c.id)).case.state).toBe("ready");
    expect((await a.act(c.id, "bad", [{ type: "approve" }], ctx())).case.state).toBe("approved");
  });
  it("blocks a second claim for the same event", async () => {
    const a = await store("dan");
    const one = await a.act(null, "1", [...filled, ...send], ctx());
    const two = await a.act(null, "2", filled, ctx());
    await expect(a.act(two.case.id, "3", send, ctx())).rejects.toThrow(SecondClaim);
    expect(one.case.state).toBe("sent");
  });
  it("never stores a readable word of a case", async () => {
    const raw = (await db.execute(sql`select body from cases`)) as unknown as { rows: { body: string }[] };
    expect(raw.rows.length).toBeGreaterThan(0);
    for (const r of raw.rows)
      for (const secret of ["Lumen", "lamp", "price"])
        expect(r.body + Buffer.from(r.body, "base64").toString("latin1")).not.toContain(secret);
  });
});

describe("one user can never reach another", () => {
  it("through the store", async () => {
    const ann = await store("ann"),
      eve = await store("eve");
    const id = (await ann.list())[0]!.case.id;
    expect(await eve.list()).toEqual([]);
    await expect(eve.get(id)).rejects.toThrow(NotFound);
    await expect(eve.act(id, "x", [{ type: "close" }], ctx())).rejects.toThrow(NotFound);
    await expect(eve.remove(id)).rejects.toThrow(NotFound);
  });
  it.each(schema.PRIVATE_TABLES)("even with raw SQL on %s", async (table) => {
    const n = await asUser(
      db,
      "eve",
      async (tx) =>
        (
          (await tx.execute(sql`select * from ${sql.identifier(table)} where user_id <> 'eve'`)) as unknown as {
            rows: unknown[];
          }
        ).rows.length,
    );
    expect(n).toBe(0);
  });
  it("by writing in their name", async () => {
    await expect(
      asUser(db, "eve", (tx) => tx.insert(schema.audit).values({ id: "x", userId: "ann", action: "forged" })),
    ).rejects.toThrow();
  });
  it("by reading accounts or shared tables", async () => {
    for (const t of ["user", "session", "account", "outcomes", "limits"])
      await expect(asUser(db, "eve", (tx) => tx.execute(sql`select * from ${sql.identifier(t)}`))).rejects.toThrow();
  });
  it("by moving encrypted text between accounts", () => {
    const mine = vault.open("ann", vault.newDataKey("ann")).seal("secret");
    expect(() => vault.open("eve", vault.newDataKey("eve")).unseal(mine)).toThrow();
    expect(() => vault.open("eve", vault.newDataKey("ann"))).toThrow();
  });
});

describe("follow-up", () => {
  it("arms one job when a claim is sent, and disarms it when they reply", async () => {
    const a = await store("fay");
    const { case: c } = await a.act(null, "1", [...filled, ...send], ctx());
    expect(await count("jobs", "fay")).toBe(1);
    await a.act(c.id, "2", [{ type: "reply", id: "r", text: "hello" }], ctx());
    expect(await count("jobs", "fay")).toBe(0);
  });
  it("runs due jobs once, retries failures and parks them after five", async () => {
    const a = await store("gus");
    await a.act(null, "1", [...filled, ...send], ctx());
    const mine = async (now: string, fail = false) => {
      let ran = 0;
      await runDueJobs(
        db,
        async (j) => {
          if (j.userId !== "gus") return;
          ran++;
          if (fail) throw new Error("push is down");
        },
        new Date(now),
      );
      return ran;
    };
    expect(await mine("2026-12-18T12:00:00Z")).toBe(0);
    let t = Date.parse("2026-12-19T12:00:00Z");
    for (let i = 0; i < 5; i++) {
      expect(await mine(new Date(t).toISOString(), true)).toBe(1);
      t += 86_400_000;
    }
    expect(await mine(new Date(t).toISOString())).toBe(0);
    const [job] = (await db.select().from(schema.jobs)).filter((j) => j.userId === "gus");
    expect(job).toMatchObject({ status: "parked", attempts: 5, lastError: "Error: push is down" });
  });
  it.each([
    ["Asia/Kolkata", "2026-12-19", "2026-12-19T03:30:00.000Z"],
    ["Europe/Paris", "2026-07-01", "2026-07-01T07:00:00.000Z"],
    ["Europe/Paris", "2026-12-19", "2026-12-19T08:00:00.000Z"],
    ["America/New_York", "2027-03-14", "2027-03-14T13:00:00.000Z"],
    ["America/New_York", "2027-03-13", "2027-03-13T14:00:00.000Z"],
  ])("nine in the morning in %s on %s", (zone, day, iso) => expect(morningOf(day, zone).toISOString()).toBe(iso));
});

describe("your data", () => {
  it("exports everything except keys", async () => {
    const a = await store("ann");
    await a.saveSettings({ modelKey: "gsk_secret" });
    await a.addInbound(JSON.stringify({ from: "x", subject: "Hi", text: "body" }));
    const out = await a.export();
    expect(out.cases).toHaveLength(1);
    expect(out.inbox[0]?.subject).toBe("Hi");
    expect(out.settings.hasModelKey).toBe(true);
    expect(JSON.stringify(out)).not.toContain("gsk_secret");
    expect(await a.modelKey()).toBe("gsk_secret");
  });
  it("deletes everything, in every table", async () => {
    const a = await store("ann");
    await a.addPush({ endpoint: "https://push/1", p256dh: "a", auth: "b" });
    await a.logModel({ provider: "x", purpose: "y", ms: 1, ok: true });
    expect(await a.usageToday()).toBe(1);
    await eraseUser(db, "ann");
    for (const t of schema.PRIVATE_TABLES) expect(await count(t, "ann")).toBe(0);
    expect(await count("cases", "bob")).toBe(1);
  });
  it("moves a guest's cases to their new account", async () => {
    const guest = await store("guest"),
      home = await store("home");
    await guest.act(null, "1", [...filled, ...send], ctx());
    await guest.moveTo(home);
    await eraseUser(db, "guest");
    const [moved] = await home.list();
    expect(moved?.case.state).toBe("sent");
    expect((await home.get(moved!.case.id)).case.id).toBe(moved!.case.id);
    expect(await count("jobs", "home")).toBe(1);
  });
});

describe("page backup", () => {
  const page = Buffer.from([0xff, 0xd8, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  const raw = async () =>
    (
      (await db.execute(sql`select user_id, body from backups`)) as unknown as {
        rows: { user_id: string; body: Uint8Array }[];
      }
    ).rows;
  it("comes back as it went in, and is unreadable in between", async () => {
    const a = await store("hal");
    const { case: c } = await a.act(null, "1", filled, ctx());
    expect(await a.saveBackup("d1", 0, c.id, page)).toBe(true);
    expect(await a.loadBackup("d1", 0)).toEqual(page);
    expect(await a.loadBackup("d1", 1)).toBeNull();
    const [row] = await raw();
    expect(Buffer.from(row!.body).includes(page.subarray(2, 10))).toBe(false);
  });
  it("can't be reached, or attached to someone else's case", async () => {
    const hal = await store("hal"),
      eve = await store("eve");
    expect(await eve.loadBackup("d1", 0)).toBeNull();
    await expect(eve.saveBackup("d9", 0, (await hal.list())[0]!.case.id, page)).rejects.toThrow(NotFound);
  });
  it("stops at one person's share", async () => {
    const a = await store("ivy");
    const { case: c } = await a.act(null, "1", filled, ctx());
    const big = Buffer.alloc(BACKUP_EACH / 2 + 1, 1);
    expect(await a.saveBackup("d1", 0, c.id, big)).toBe(true);
    expect(await a.saveBackup("d1", 1, c.id, big)).toBe(false);
  });
  it("goes when the case goes, and when backup is turned off", async () => {
    const a = await store("ivy");
    await a.remove((await a.list())[0]!.case.id);
    expect(await count("backups", "ivy")).toBe(0);
    const hal = await store("hal");
    await hal.dropBackups();
    expect(await count("backups", "hal")).toBe(0);
  });
  it("follows a guest into their account", async () => {
    const guest = await store("guest2"),
      home = await store("home2");
    const { case: c } = await guest.act(null, "1", filled, ctx());
    await guest.saveSettings({ backup: true, country: "IN" });
    await guest.saveBackup(c.docs[0]!.id, 0, c.id, page);
    await guest.moveTo(home);
    await eraseUser(db, "guest2");
    expect(await home.loadBackup(c.docs[0]!.id, 0)).toEqual(page);
    expect(await home.settings()).toMatchObject({ backup: true, country: "IN" });
  });
});

it("limits requests, then lets them through again", async () => {
  expect([await takeToken(db, "k", 2, 60), await takeToken(db, "k", 2, 60), await takeToken(db, "k", 2, 60)]).toEqual([
    true,
    true,
    false,
  ]);
  await db.execute(sql`update limits set resets_at = now() - interval '1 second'`);
  expect(await takeToken(db, "k", 2, 60)).toBe(true);
});
it("refuses a shortened or altered seal", () => {
  const box = vault.open("ann", vault.newDataKey("ann")),
    raw = Buffer.from(box.seal("secret"), "base64");
  expect(() => box.unseal(raw.subarray(0, 20).toString("base64"))).toThrow();
  raw[raw.length - 1]! ^= 1;
  expect(() => box.unseal(raw.toString("base64"))).toThrow();
});
it("refuses a weak master key", () => expect(() => new Vault("c2hvcnQ=")).toThrow());
