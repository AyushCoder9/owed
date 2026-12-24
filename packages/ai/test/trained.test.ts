import { classify, guess } from "@owed/core";
import { describe, expect, it } from "vitest";
import { REPLIES, TYPES } from "../src/trained";
import checks from "./model-checks.json";

describe("the trained models", () => {
  it.each([
    ["kinds of case", TYPES, checks[0]!],
    ["replies", REPLIES, checks[1]!],
  ])("give the same answers here as where they were trained: %s", (_, model, rows) => {
    for (const { text, label, sure } of rows) {
      const got = guess(model, text);
      expect(got.sure, text).toBeCloseTo(sure, 1);
      if (sure > 0.35) expect(got.label, text).toBe(label);
    }
  });
  it("say nothing when unsure", () => {
    expect(classify("hello there", TYPES).type).toBeNull();
    expect(classify("", TYPES).type).toBeNull();
    expect(classify("🙂🙂🙂", TYPES).type).toBeNull();
  });
  it("never overrule the telling words", () =>
    expect(classify("UPI transaction failed, amount debited", TYPES)).toEqual(
      classify("UPI transaction failed, amount debited"),
    ));
});
