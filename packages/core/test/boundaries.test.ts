import { describe, expect, it } from "vitest";
import {
  type Airport,
  airportIn,
  all,
  any,
  atLeast,
  type Cond,
  countDays,
  daysOver,
  daysWithin,
  decide,
  dueDay,
  eur,
  Facts,
  factDef,
  factsFrom,
  formatDay,
  formatMoney,
  inr,
  is,
  isDay,
  isFactKey,
  isUsHoliday,
  isWorkingDay,
  lessThan,
  minOf,
  money,
  moreThan,
  not,
  oneOf,
  parseDay,
  parseMoney,
  payBy,
  prove,
  type Rule,
} from "../src";

const TODAY = "2026-12-20";
const answer = (c: Cond, facts: Parameters<typeof factsFrom>[0]) => prove(c, new Facts(factsFrom(facts), TODAY));
const CDG: Airport = { code: "CDG", city: "Paris", country: "FR", lat: 49.0097, lon: 2.5479 };

describe("numbers sit exactly on their limit", () => {
  it.each([
    [179, "no", "no", "yes"],
    [180, "yes", "no", "no"],
    [181, "yes", "yes", "no"],
  ] as const)("%i minutes", (delay, least, more, less) => {
    const f = { "flight.delay": delay };
    expect([atLeast, moreThan, lessThan].map((op) => answer(op("flight.delay", 180), f).result)).toEqual([
      least,
      more,
      less,
    ]);
    expect(answer(atLeast("flight.delay", 180), f).measured).toBe(delay);
  });
  it("measures only numbers", () => expect(answer(is("place", "IN"), { place: "IN" }).measured).toBeUndefined());
});

describe("counting days", () => {
  const from = "payment.debitedOn",
    back = { when: "payment.returned", on: "payment.returnedOn" } as const;
  const run = (c: Cond, on: string | null, returned: boolean | null = true) =>
    answer(c, { [from]: "2026-12-01", "payment.returned": returned, "payment.returnedOn": on });
  it.each([
    ["2026-12-02", "no"],
    ["2026-12-03", "yes"],
  ])("more than one day by %s: %s", (on, result) => expect(run(daysOver(from, back, 1), on).result).toBe(result));
  it.each([
    ["2026-11-30", "no"],
    ["2026-12-01", "yes"],
    ["2026-12-06", "yes"],
    ["2026-12-07", "no"],
  ])("within five days by %s: %s", (on, result) => expect(run(daysWithin(from, back, 5), on).result).toBe(result));
  it("counts up to today while the money is still missing", () =>
    expect(run(daysOver(from, back, 1), null, false)).toMatchObject({ result: "yes", measured: 19 }));
  it("counts to today when a rule says so", () =>
    expect(answer(daysOver(from, "today", 18), { [from]: "2026-12-01" })).toMatchObject({
      result: "yes",
      measured: 19,
    }));
  it("counts to a plain date", () =>
    expect(
      answer(daysOver(from, "payment.returnedOn", 1), { [from]: "2026-12-01", "payment.returnedOn": "2026-12-05" })
        .measured,
    ).toBe(4));
  it("names each missing piece, in order", () => {
    expect(run(daysOver(from, back, 1), null).missing).toEqual(["payment.returnedOn"]);
    expect(run(daysOver(from, back, 1), null, null).missing).toEqual(["payment.returned"]);
    expect(answer(daysOver(from, "payment.returnedOn", 1), {}).missing).toEqual([from, "payment.returnedOn"]);
    expect(answer(daysOver(from, "today", 1), {}).missing).toEqual([from]);
  });
  it("uses the calendar the rule names", () =>
    expect(
      answer(daysOver(from, "payment.returnedOn", 3, "in-bank"), {
        [from]: "2026-12-10",
        "payment.returnedOn": "2026-12-15",
      }),
    ).toMatchObject({ result: "no", measured: 3 }));
});

it("matches choices and places", () => {
  expect(answer(oneOf("order.problem", "missing", "wrong"), { "order.problem": "wrong" }).result).toBe("yes");
  expect(answer(oneOf("order.problem", "missing", "wrong"), { "order.problem": "bad" }).result).toBe("no");
  expect(answer(airportIn("flight.from", "France", ["FR"]), { "flight.from": CDG }).result).toBe("yes");
  expect(answer(airportIn("flight.from", "India", ["IN"]), { "flight.from": CDG }).result).toBe("no");
});
it("keeps the whole tree for the proof", () => {
  const p = answer(all(is("place", "IN"), not(any(is("company", "x")))), { place: "IN", company: "y" });
  expect(p.children?.[0]?.result).toBe("yes");
  expect(p.children?.[1]?.children?.[0]?.children?.[0]?.result).toBe("no");
});
it("asks for each fact once", () =>
  expect(answer(all(is("company", "x"), is("company", "y")), {}).missing).toEqual(["company"]));

describe("calendars", () => {
  // Friday 3 July 2026 is the observed holiday. The 4th and 5th are the weekend.
  it.each([
    ["calendar", 7],
    ["weekdays", 5],
    ["us-business", 4],
    ["in-bank", 6],
  ] as const)("%s: %i days in one week", (cal, n) => {
    expect(countDays("2026-07-01", "2026-07-08", cal)).toBe(n);
    expect(countDays("2026-07-08", "2026-07-08", cal)).toBe(0);
  });
  it.each([
    ["calendar", "2026-07-05"],
    ["weekdays", "2026-07-07"],
    ["us-business", "2026-07-08"],
    ["in-bank", "2026-07-06"],
  ] as const)("%s: four days on", (cal, due) => expect(dueDay("2026-07-01", 4, cal)).toBe(due));
  it("keeps the sign when the end comes first", () => {
    expect(countDays("2026-07-08", "2026-07-01", "calendar")).toBe(-7);
    expect(countDays("2026-07-08", "2026-07-01", "weekdays")).toBeLessThan(0);
  });
  it("treats every weekday correctly", () => {
    const week = ["2026-07-13", "2026-07-14", "2026-07-15", "2026-07-16", "2026-07-17", "2026-07-18", "2026-07-19"];
    expect(week.map((d) => isWorkingDay(d, "weekdays"))).toEqual([true, true, true, true, true, false, false]);
    expect(week.map((d) => isWorkingDay(d, "in-bank"))).toEqual([true, true, true, true, true, true, false]);
    expect(week.every((d) => isWorkingDay(d, "calendar"))).toBe(true);
    expect(isWorkingDay("2026-12-25", "weekdays")).toBe(true);
    expect(isWorkingDay("2026-12-25", "us-business")).toBe(false);
  });
  it("finds exactly eleven US holidays, plus the observed one, in 2026", () => {
    const days = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
    expect(days.filter(isUsHoliday)).toEqual([
      "2026-01-01",
      "2026-01-19",
      "2026-02-16",
      "2026-05-25",
      "2026-06-19",
      "2026-07-03",
      "2026-07-04",
      "2026-09-07",
      "2026-10-12",
      "2026-11-11",
      "2026-11-26",
      "2026-12-25",
    ]);
  });
  it("moves a Sunday holiday to Monday", () => {
    const days = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
    expect(days.filter(isUsHoliday)).toEqual([
      "2027-01-01",
      "2027-01-18",
      "2027-02-15",
      "2027-05-31",
      "2027-06-18",
      "2027-06-19",
      "2027-07-04",
      "2027-07-05",
      "2027-09-06",
      "2027-10-11",
      "2027-11-11",
      "2027-11-25",
      "2027-12-24",
      "2027-12-25",
      "2027-12-31",
    ]);
  });
});

describe("reading and writing", () => {
  it("writes days in words", () => {
    expect(formatDay("2026-12-03")).toBe("3 December 2026");
    expect(formatDay("2026-12-03", "hi")).toContain("2026");
  });
  it.each([
    ["x2026-12-03", false],
    ["2026-12-03x", false],
    ["2026-12-03", true],
    [20261203, false],
    [undefined, false],
    ["2026-13-01", false],
  ])("%s is a day: %s", (v, ok) => expect(isDay(v)).toBe(ok));
  it.each([
    ["Jan", "01"],
    ["Feb", "02"],
    ["March", "03"],
    ["Apr.", "04"],
    ["May", "05"],
    ["June", "06"],
    ["Jul", "07"],
    ["Aug", "08"],
    ["Sept", "09"],
    ["Oct", "10"],
    ["Nov", "11"],
    ["Dec", "12"],
  ])("reads %s", (name, mm) => {
    expect(parseDay(`4 ${name} 2026`)).toBe(`2026-${mm}-04`);
    expect(parseDay(`${name} 14, 2026`)).toBe(`2026-${mm}-14`);
  });
  it.each([
    ["4  -  Dec , 2026", "2026-12-04"],
    ["December  4th  2026", "2026-12-04"],
    ["4 Dec '26", "2026-12-04"],
    ["4.12.2026", "2026-12-04"],
    ["14-12-26", "2026-12-14"],
  ])("reads %s", (t, d) => expect(parseDay(t)).toBe(d));
  it("does not invent a month", () => expect(parseDay("4 Foo 2026")).toBeNull());
  it("writes money the local way", () => {
    expect(formatMoney(inr(124500))).toBe("₹1,24,500");
    expect(formatMoney(money(12345, "INR"))).toBe("₹123.45");
    expect(formatMoney(eur(250))).toBe("€250");
    expect(formatMoney(eur(250), "de")).toBe("250\u00a0€");
    expect(formatMoney(money(1200, "JPY"))).toBe("¥1,200");
    expect(formatMoney(money(1500, "KWD"))).toContain("1.500");
  });
  it.each([
    ["12 GBP", "GBP"],
    ["12 EUR", "EUR"],
    ["INR 12", "INR"],
    ["rs 12", "INR"],
    ["12 usd", "USD"],
  ])("knows the currency of %s", (t, c) => expect(parseMoney(t)?.currency).toBe(c));
  it("reads thousands without decimals", () => {
    expect(parseMoney("€1.234")).toEqual(eur(1234));
    expect(parseMoney("1,234.5", "KWD")).toEqual({ minor: 1234500, currency: "KWD" });
  });
  it("picks the smaller amount", () => {
    expect(minOf(inr(1), inr(2))).toEqual(inr(1));
    expect(minOf(inr(2), inr(1))).toEqual(inr(1));
  });
});

describe("dated rules", () => {
  const version = (id: string, from: string, to: string | null): Rule => ({
    id,
    family: "f",
    types: ["order"],
    title: { en: "", hi: "" },
    inForce: { from, to },
    datedBy: "order.day",
    source: { publisher: "", reference: "", url: "", quote: "", checkedOn: TODAY },
    scope: all(),
    when: is("order.problem", "missing"),
    remedy: { en: "", hi: "" },
    payWithin: { days: 3, calendar: "weekdays" },
    slot: "s",
  });
  const rules = [version("old", "2020-01-01", "2026-06-01"), version("new", "2026-06-01", null)];
  const used = (day: string | null) =>
    decide(rules, "order", factsFrom({ "order.day": day, "order.problem": "missing" }), TODAY).results.map(
      (r) => r.ruleId,
    );
  it("switches on the day the new law starts", () => {
    expect(used("2026-05-31")).toEqual(["old"]);
    expect(used("2026-06-01")).toEqual(["new"]);
    expect(used("2020-01-01")).toEqual(["old"]);
    expect(used("2019-12-31")).toEqual([]);
  });
  it("uses one version to ask questions while the date is unknown", () => expect(used(null)).toEqual(["old"]));
  it("ignores other kinds of case", () =>
    expect(decide(rules, "flight", {}, TODAY)).toMatchObject({ verdict: "no-rule", ask: null, stuckOn: [] }));
  it("stays 'no' when the date is unknown but the facts already rule it out", () =>
    expect(decide(rules, "order", factsFrom({ "order.problem": "bad" }), TODAY)).toMatchObject({
      verdict: "not-owed",
      ask: null,
    }));
  it("asks the question that is closest to an answer first", () => {
    const far: Rule = {
      ...version("far", "2020-01-01", null),
      family: "g",
      when: all(is("order.problem", "missing"), is("company", "x"), is("place", "IN")),
    };
    expect(
      decide([far, version("near", "2020-01-01", null)], "order", factsFrom({ "order.day": "2026-06-01" }), TODAY).ask,
    ).toBe("order.problem");
    const near: Rule = { ...version("near", "2020-01-01", null), when: is("order.refunded", false) };
    expect(decide([far, near], "order", factsFrom({ "order.day": "2026-06-01" }), TODAY).ask).toBe("order.refunded");
  });
  it("records the day it decided", () => expect(decide(rules, "order", {}, TODAY).decidedOn).toBe(TODAY));
  it("works out when payment is due", () => expect(payBy(rules[1]!, "2026-12-18")).toBe("2026-12-23"));
  it("lets real failures through instead of asking a question", () => {
    const broken: Rule = {
      ...rules[1]!,
      amount: () => {
        throw new Error("bug");
      },
    };
    expect(() =>
      decide([broken], "order", factsFrom({ "order.day": "2026-07-01", "order.problem": "missing" }), TODAY),
    ).toThrow("bug");
  });
  it("gives rules typed access to facts", () => {
    const f = new Facts(
      factsFrom({
        "flight.from": CDG,
        "flight.to": { ...CDG, lat: 50.0097 },
        "flight.delay": 5,
        company: "x",
        "order.day": "2026-12-01",
      }),
      TODAY,
    );
    expect([f.km(), f.number("flight.delay"), f.text("company"), f.days("order.day", "today"), f.end("today")]).toEqual(
      [111, 5, "x", 19, TODAY],
    );
    expect(() => f.money("order.value")).toThrow("order.value");
    expect(() => f.days("order.day", "shop.dueBy")).toThrow("shop.dueBy");
  });
});

it("knows its fact names", () => {
  expect(isFactKey("place")).toBe(true);
  expect(isFactKey("toString")).toBe(false);
  expect(factDef("place").kind).toBe("choice");
});
