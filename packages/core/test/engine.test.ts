import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  add,
  addDays,
  all,
  any,
  atLeast,
  type Cond,
  countDays,
  daysBetween,
  decide,
  distanceKm,
  dueDay,
  eur,
  type FactKey,
  Facts,
  factsFrom,
  formatMoney,
  inr,
  is,
  isDay,
  isUsHoliday,
  isWorkingDay,
  minOf,
  money,
  not,
  parseDay,
  parseMoney,
  prove,
  type Rule,
  type Tri,
  times,
  totals,
} from "../src";

describe("money", () => {
  it("never holds a fraction of a minor unit", () => expect(() => money(1.5, "INR")).toThrow(RangeError));
  it("refuses to mix currencies", () => {
    expect(() => add(inr(1), eur(1))).toThrow(TypeError);
    expect(() => minOf(inr(1), eur(1))).toThrow(TypeError);
  });
  it("keeps totals apart by currency", () => expect(totals([inr(1), eur(2), inr(3)])).toEqual([inr(4), eur(2)]));
  it("multiplies whole amounts", () => expect(times(inr(100), 7)).toEqual(inr(700)));
  it.each([
    ["₹1,24,500.00", 12450000, "INR"],
    ["Rs. 500", 50000, "INR"],
    ["1.234,56 €", 123456, "EUR"],
    ["USD 40", 4000, "USD"],
    ["$1,000", 100000, "USD"],
    ["£9.5", 950, "GBP"],
    ["Rs 700/-", 70000, "INR"],
    ["€250.", 25000, "EUR"],
  ])("reads %s", (text, minor, currency) => expect(parseMoney(text)).toEqual({ minor, currency }));
  it("says nothing when it cannot tell", () => {
    expect(parseMoney("500")).toBeNull();
    expect(parseMoney("₹")).toBeNull();
    expect(parseMoney("500", "INR")).toEqual(inr(500));
  });
  it("respects currencies without decimals", () =>
    expect(parseMoney("1200", "JPY")).toEqual({ minor: 1200, currency: "JPY" }));
  it("reads back what it writes", () =>
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e11 }), fc.constantFrom("INR", "EUR", "USD", "GBP"), (minor, currency) => {
        expect(parseMoney(formatMoney({ minor, currency }))).toEqual({ minor, currency });
      }),
    ));
});

describe("dates", () => {
  const anyDay = fc.integer({ min: 0, max: 20000 }).map((n) => addDays("2000-01-01", n));
  it.each([
    ["3 Dec 2026", "2026-12-03"],
    ["Dec 3, 2026", "2026-12-03"],
    ["2026-12-03", "2026-12-03"],
    ["03/12/2026", "2026-12-03"],
    ["1st January 2027", "2027-01-01"],
    ["03-Dec-26", "2026-12-03"],
    ["on 9.11.26 at", "2026-11-09"],
  ])("reads %s", (text, day) => expect(parseDay(text)).toBe(day));
  it("reads US order when asked", () => expect(parseDay("03/12/2026", true)).toBe("2026-03-12"));
  it.each(["31/02/2026", "hello", "12:40", "99/99/9999"])("refuses %s", (text) => expect(parseDay(text)).toBeNull());
  it("knows a real day", () => {
    expect(isDay("2028-02-29")).toBe(true);
    expect(isDay("2027-02-29")).toBe(false);
  });
  it.each([
    "2026-01-01",
    "2026-01-19",
    "2026-02-16",
    "2026-05-25",
    "2026-06-19",
    "2026-07-03",
    "2026-09-07",
    "2026-10-12",
    "2026-11-11",
    "2026-11-26",
    "2026-12-25",
    "2023-01-02",
  ])("%s is a US holiday", (d) => expect(isUsHoliday(d)).toBe(true));
  it.each(["2026-05-18", "2026-11-19", "2026-09-14", "2026-12-24", "2026-07-06"])("%s is not", (d) =>
    expect(isUsHoliday(d)).toBe(false),
  );
  it("closes Indian banks on the second and fourth Saturday only", () => {
    expect(["2026-12-05", "2026-12-12", "2026-12-19", "2026-12-26"].map((d) => isWorkingDay(d, "in-bank"))).toEqual([
      true,
      false,
      true,
      false,
    ]);
    expect(isWorkingDay("2026-12-06", "in-bank")).toBe(false);
  });
  it("adding days and counting them agree", () =>
    fc.assert(
      fc.property(anyDay, fc.integer({ min: -900, max: 900 }), (d, n) => {
        expect(daysBetween(d, addDays(d, n))).toBe(n);
      }),
    ));
  it("a due day is a working day with exactly that many days counted", () =>
    fc.assert(
      fc.property(
        anyDay,
        fc.integer({ min: 1, max: 40 }),
        fc.constantFrom("in-bank" as const, "us-business" as const, "weekdays" as const),
        (d, n, cal) => {
          const due = dueDay(d, n, cal);
          expect(countDays(d, due, cal)).toBe(n);
          expect(isWorkingDay(due, cal)).toBe(true);
        },
      ),
    ));
});

describe("three-valued logic", () => {
  const YES = is("place", "IN"),
    NO = is("place", "US"),
    UNKNOWN = is("company", "x");
  const f = new Facts(factsFrom({ place: "IN" }), "2026-12-20");
  const r = (c: Cond): Tri => prove(c, f).result;
  it("all", () =>
    expect([all(YES, YES), all(YES, UNKNOWN), all(UNKNOWN, NO)].map(r)).toEqual(["yes", "unknown", "no"]));
  it("any", () => expect([any(NO, NO), any(NO, UNKNOWN), any(UNKNOWN, YES)].map(r)).toEqual(["no", "unknown", "yes"]));
  it("not", () => expect([not(YES), not(NO), not(UNKNOWN)].map(r)).toEqual(["no", "yes", "unknown"]));
  it("asks for nothing once the answer is settled", () => {
    expect(prove(all(UNKNOWN, NO), f).missing).toEqual([]);
    expect(prove(all(YES, UNKNOWN), f).missing).toEqual(["company"]);
  });
});

const rule = (id: string, over: Partial<Rule> = {}): Rule => ({
  id,
  family: id,
  types: ["order"],
  title: { en: id, hi: id },
  inForce: { from: "2000-01-01", to: null },
  datedBy: "order.day",
  source: { publisher: "p", reference: "r", url: "https://x", quote: "q", checkedOn: "2026-12-01" },
  scope: is("place", "IN"),
  when: is("order.problem", "missing"),
  amount: (f) => ({ sure: f.money("order.value"), steps: [] }),
  remedy: { en: "", hi: "" },
  payWithin: { days: 7, calendar: "calendar" },
  slot: id,
  ...over,
});
const FULL = { place: "IN", "order.problem": "missing", "order.day": "2026-12-01", "order.value": inr(100) } as const;
const run = (rules: Rule[], facts: Parameters<typeof factsFrom>[0]) =>
  decide(rules, "order", factsFrom(facts), "2026-12-20");

describe("decide", () => {
  it("adds up separate losses", () => expect(run([rule("a"), rule("b")], FULL).total).toEqual([inr(200)]));
  it("pays once for one loss, and picks the larger", () => {
    const big = rule("big", { slot: "s", amount: () => ({ sure: inr(900), steps: [] }) });
    const d = run([rule("small", { slot: "s" }), big], FULL);
    expect(d.total).toEqual([inr(900)]);
    expect(d.results.find((r) => r.ruleId === "small")?.coveredBy).toBe("big");
  });
  it("proves the right even while the sum is unknown", () => {
    const d = run([rule("a")], { ...FULL, "order.value": null });
    expect(d).toMatchObject({ verdict: "owed", total: [], stuckOn: ["order.value"], ask: null });
  });
  it("asks for the sum when it has not been asked yet", () => {
    const { "order.value": _, ...rest } = FULL;
    expect(run([rule("a")], rest).ask).toBe("order.value");
  });
  it("will not say yes without the date that picks the law", () => {
    const { "order.day": _, ...rest } = FULL;
    expect(run([rule("a")], rest)).toMatchObject({ verdict: "need-info", ask: "order.day" });
  });
  it("tells 'nothing owed' apart from 'no rule here'", () => {
    expect(run([rule("a")], { ...FULL, "order.problem": "dislike" }).verdict).toBe("not-owed");
    expect(run([rule("a")], { ...FULL, place: "US" }).verdict).toBe("no-rule");
  });
  it("shows the most the rule allows beside the certain sum", () => {
    const d = run([rule("a", { amount: () => ({ sure: eur(300), upTo: eur(600), steps: [] }) })], FULL);
    expect([d.total, d.upTo]).toEqual([[eur(300)], [eur(600)]]);
  });
  it("holds an opt-in rule back until it is wanted", () => {
    const extra = rule("x", { optIn: "promise.exists" });
    expect(run([extra], FULL).results).toEqual([]);
    expect(run([extra], { ...FULL, "promise.exists": true }).results).toHaveLength(1);
  });
});

describe("properties of any condition", () => {
  const facts = fc.record({
    place: fc.option(fc.constantFrom("IN", "US")),
    "order.problem": fc.option(fc.constantFrom("missing", "wrong")),
    "flight.delay": fc.option(fc.integer({ min: 0, max: 400 })),
    "order.refunded": fc.option(fc.boolean()),
  });
  const leaf = fc.constantFrom<Cond>(
    is("place", "IN"),
    is("order.problem", "missing"),
    atLeast("flight.delay", 180),
    is("order.refunded", false),
  );
  const { cond } = fc.letrec<{ cond: Cond }>((tie) => ({
    cond: fc.oneof(
      { maxDepth: 4 },
      leaf,
      fc.array(tie("cond"), { minLength: 1, maxLength: 3 }).map((of) => all(...of)),
      fc.array(tie("cond"), { minLength: 1, maxLength: 3 }).map((of) => any(...of)),
      tie("cond").map(not),
    ),
  }));
  it("a settled answer never changes when a missing fact is filled in", () =>
    fc.assert(
      fc.property(cond, facts, facts, (c, some, more) => {
        const before = prove(c, new Facts(factsFrom(some), "2026-12-20")).result;
        const merged = Object.fromEntries(Object.entries(some).map(([k, v]) => [k, v ?? more[k as keyof typeof more]]));
        if (before !== "unknown") expect(prove(c, new Facts(factsFrom(merged), "2026-12-20")).result).toBe(before);
      }),
      { numRuns: 1000 },
    ));
  it("an open question always names a fact we do not have", () =>
    fc.assert(
      fc.property(cond, facts, (c, some) => {
        const p = prove(c, new Facts(factsFrom(some), "2026-12-20"));
        expect(p.missing.length > 0).toBe(p.result === "unknown");
        for (const k of p.missing) expect(some[k as keyof typeof some] ?? null).toBeNull();
      }),
    ));
  it("the order of facts does not matter", () =>
    fc.assert(
      fc.property(cond, facts, (c, some) => {
        const back = Object.fromEntries(Object.entries(some).reverse()) as Partial<Record<FactKey, never>>;
        expect(prove(c, new Facts(factsFrom(back), "2026-12-20")).result).toBe(
          prove(c, new Facts(factsFrom(some), "2026-12-20")).result,
        );
      }),
    ));
});

it("measures the great circle", () => {
  const cdg = { code: "CDG", city: "", country: "FR", lat: 49.0097, lon: 2.5479 };
  const jfk = { code: "JFK", city: "", country: "US", lat: 40.6413, lon: -73.7781 };
  expect(Math.abs(distanceKm(cdg, jfk) - 5830)).toBeLessThan(15);
});
