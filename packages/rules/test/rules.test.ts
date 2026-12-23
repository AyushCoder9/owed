import { readFileSync } from "node:fs";
import { applicable, decide, FACTS, type FactKey, Facts, factsFrom } from "@owed/core";
import { describe, expect, it } from "vitest";
import { POLICIES, RULES, ruleById } from "../src";
import { SUITES } from "./cases";

const flat = (s: string) => s.replace(/\s+/g, " ").trim();
const copyOf = (file: string) => flat(readFileSync(new URL(`../sources/${file}`, import.meta.url), "utf8"));

describe("every rule is backed by its official text", () => {
  for (const r of RULES.filter((r) => r.source.copy)) {
    it(`${r.id}: the quote is in the stored copy`, () => {
      expect(copyOf(r.source.copy!)).toContain(flat(r.source.quote));
      expect(r.source.url).toMatch(/^https:\/\//);
    });
  }
  for (const p of POLICIES)
    it(`${p.id}: the quote is in the stored copy`, () => expect(copyOf(p.copy)).toContain(flat(p.quote)));
  it("only the user's own documents may lack a stored copy", () => {
    expect(
      RULES.filter((r) => !r.source.copy)
        .map((r) => r.id)
        .every((id) => id.startsWith("any.")),
    ).toBe(true);
  });
});

describe("every rule is tested on both sides", () => {
  for (const r of RULES) {
    it(`${r.id} has a yes, a no, a missing fact and at least six cases`, () => {
      const rows = SUITES.find((s) => s.rule === r.id)?.rows ?? [];
      expect(rows.length).toBeGreaterThanOrEqual(6);
      const seen = new Set(rows.map((row) => row[2]));
      for (const needed of ["yes", "no", "unknown"] as const) expect(seen).toContain(needed);
    });
  }
  it("rule ids are unique", () => expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length));
});

for (const s of SUITES) {
  describe(s.rule, () => {
    for (const [name, change, expected, amount, today] of s.rows) {
      it(`${name}: ${expected}`, () => {
        const facts = factsFrom({ ...s.base, ...change });
        const d = decide(RULES, s.type, facts, today ?? s.today);
        const r = d.results.find((x) => x.ruleId === s.rule);
        expect(r?.result ?? "off").toBe(expected);
        if (amount) expect(r?.amount?.sure).toEqual(amount);
        if (r?.amount) {
          // The steps shown to the user must add up to the figure we show.
          expect(r.amount.steps.reduce((n, step) => n + (step.amount?.minor ?? 0), 0)).toBe(r.amount.sure.minor);
        }
      });
    }
  });
}

describe("versions", () => {
  it("never have two versions of one right in force on the same day", () => {
    for (const day of [
      "2019-12-01",
      "2024-06-01",
      "2026-12-31",
      "2027-01-01",
      "2027-10-22",
      "2027-10-23",
      "2030-01-01",
    ]) {
      for (const type of new Set(RULES.flatMap((r) => r.types))) {
        const dated = Object.fromEntries(
          (Object.keys(FACTS) as FactKey[]).filter((k) => FACTS[k].kind === "day").map((k) => [k, day]),
        );
        const families = applicable(RULES, type, new Facts(factsFrom(dated), day)).map((r) => r.family);
        expect(new Set(families).size).toBe(families.length);
      }
    }
  });
  it("finds a rule by id", () => expect(ruleById("eu.261.denied")?.family).toBe("eu.261.denied"));
});
