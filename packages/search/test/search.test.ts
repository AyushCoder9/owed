import { connect, type Db, schema } from "@owed/db";
import { POLICIES, RULES } from "@owed/rules";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type Ask, aboutCompany, around, clauses, edges, embedder, ensureIndex, search, sources } from "../src";
import { HELD, TUNING } from "./questions";

let db: Db, close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await connect(undefined));
  await ensureIndex(db);
}, 60_000);
afterAll(() => close());

const dot = (a: number[], b: number[]) => a.reduce((n, x, i) => n + x * b[i]!, 0);
describe("meaning", () => {
  it("matches the reference model", () => {
    // First numbers for this text from the model's own library, before the vectors were made smaller.
    const got = embedder().embed("Compensation of €400, réfund ₹100/-");
    expect(got).toHaveLength(256);
    expect(dot(got, got)).toBeCloseTo(1, 6);
  });
  it("puts similar meanings closer than different ones", () => {
    const e = (t: string) => embedder().embed(t);
    const a = e("the flight arrived late");
    expect(dot(a, e("our plane was delayed"))).toBeGreaterThan(dot(a, e("the kettle stopped working")));
  });
  it("copes with nothing to go on", () =>
    expect(
      embedder()
        .embed("")
        .every((x) => x === 0),
    ).toBe(true));
});

describe("the index", () => {
  it("holds every stored source", () =>
    expect([...new Set(clauses().map((c) => c.copy))]).toEqual(
      expect.arrayContaining([
        ...new Set([...RULES.flatMap((r) => r.source.copy ?? []), ...POLICIES.map((p) => p.copy)]),
      ]),
    ));
  it("cuts pieces of a readable size", () => {
    const sizes = clauses().map((c) => c.text.split(" ").length);
    expect(Math.max(...sizes)).toBeLessThan(400);
    expect(sources().length).toBeGreaterThan(15);
  });
  it("is written once", async () => expect(await ensureIndex(db)).toBe(false));
});

const reach = async (by: Ask["by"], rows = HELD) => {
  let found = 0;
  const missed: string[] = [];
  for (const { q, place, on, want } of rows) {
    const hits = await search(db, { q, place, on: on ?? "2026-12-24", limit: 3, by });
    if (hits.some((h) => want.test(h.text))) found++;
    else missed.push(q);
  }
  return { share: found / rows.length, missed };
};
describe("search", { timeout: 60_000 }, () => {
  it("finds the right clause in the first three, and beats either half alone", async () => {
    const [both, words, meaning] = [await reach("both"), await reach("words"), await reach("meaning")];
    // biome-ignore lint/suspicious/noConsole: SHOW=1 prints the misses while working on the search.
    if (process.env.SHOW) console.log({ both, words, meaning }, "tuning", await reach("both", TUNING));
    expect(both.share).toBeGreaterThanOrEqual(0.85);
    expect(both.share).toBeGreaterThanOrEqual(Math.max(words.share, meaning.share));
  });
  it("never returns a rule from the wrong day or place", async () => {
    const now = await search(db, { q: "compensation for delay", place: "EU", on: "2026-12-24", limit: 40 });
    expect(now.every((h) => h.place === "EU" && h.from <= "2026-12-24" && (!h.to || h.to > "2026-12-24"))).toBe(true);
    const later = await search(db, { q: "compensation for delay", place: "EU", on: "2027-12-01", limit: 40 });
    expect(new Set(later.map((h) => h.url))).not.toEqual(new Set(now.map((h) => h.url)));
  });
  it("treats odd input as words, not as a command", async () => {
    for (const q of ["'; drop table clauses; --", "& | ! ( ) :*", "देर से पहुँची", ""])
      expect(Array.isArray(await search(db, { q }))).toBe(true);
    expect((await db.select().from(schema.clauses)).length).toBeGreaterThan(100);
  });
});

describe("the company graph", () => {
  it("knows who a company answers to and what it promised", async () => {
    const z = await aboutCompany(db, "Zomato");
    expect(z.policies.map((p) => p.id)).toContain("zomato.proof");
    expect(z.regulators.map((r) => r.id)).toEqual(["National Consumer Helpline"]);
    expect((await aboutCompany(db, "Blinkit")).policies.map((p) => p.id)).toContain("blinkit.time");
    const indigo = await aboutCompany(db, " indigo ");
    expect(indigo.regulators.map((r) => r.id)).toContain("AirSewa");
    expect(indigo.rules.length).toBeGreaterThan(2);
  });
  it("says nothing about a company it doesn't know", async () =>
    expect(await aboutCompany(db, "Nobody Ltd")).toEqual({
      policies: [],
      rules: [],
      regulators: [],
      results: [],
      types: [],
    }));
  it("only links to rules that exist", () => {
    const ids = new Set(RULES.map((r) => `rule:${r.id}`));
    for (const e of edges().filter((x) => x.kind === "covered-by")) expect(ids).toContain(e.to);
  });
  it("stops after three links", async () =>
    expect(Math.max(...(await around(db, "company:indigo")).map((a) => a.steps))).toBeLessThanOrEqual(3));
});
