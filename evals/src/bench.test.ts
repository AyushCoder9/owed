import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  answerPractice,
  answerReply,
  buildLetter,
  checkLetter,
  checkReply,
  type ReplyLabel,
  STYLES,
  type StyleId,
  scoreOf,
  startPractice,
  suggestAnswer,
} from "@owed/ai";
import { REPLIES, TYPES } from "@owed/ai/trained";
import { apply, type Case, classify, type FactKey, type Money, newCase } from "@owed/core";
import { RULES } from "@owed/rules";
import { docFrom, openSample, SAMPLES } from "@owed/samples";
import { describe, expect, it } from "vitest";
import { type BenchCase, CASES } from "./cases";

const same = (a: Money | undefined, b: Money | undefined) => a?.minor === b?.minor && a?.currency === b?.currency;
const pct = (n: number, of: number) => (of === 0 ? 1 : n / of);

/** Reads the document, then answers only what the engine asks, as a truthful person would. */
function solve(b: BenchCase): { c: Case; asked: FactKey[] } {
  const ctx = { today: b.today, at: b.today, rules: RULES };
  let c = apply(newCase(b.id, b.today), docFrom({ id: "d", name: "d", kind: "text", text: b.doc }, "", null), ctx);
  if (c.type !== b.type) c = apply(c, { type: "set-type", caseType: b.type }, ctx);
  const asked: FactKey[] = [];
  for (let i = 0; i < 20 && c.decision?.ask; i++) {
    const key = c.decision.ask;
    asked.push(key);
    c = apply(c, { type: "set-fact", key, value: b.truth[key] ?? null }, ctx);
  }
  return { c, asked };
}

const solved = CASES.map((b) => ({ b, ...solve(b) }));
const said = (c: Case) => c.decision?.verdict === "owed";
const failures = solved.flatMap(({ b, c }) => {
  const got = said(c),
    total = c.decision?.total[0];
  if (got !== b.want.owed)
    return [{ id: b.id, problem: got ? "Claimed when nothing is owed" : "Missed a valid claim", doc: b.doc }];
  if (got && b.want.amount && !same(total, b.want.amount))
    return [{ id: b.id, problem: `Wrong amount: ${total?.minor} instead of ${b.want.amount.minor}`, doc: b.doc }];
  return [];
});
const none = solved.filter((x) => !x.b.want.owed),
  some = solved.filter((x) => x.b.want.owed),
  sums = some.filter((x) => x.b.want.amount && said(x.c)),
  asks = solved.filter((x) => x.b.mustAsk);
const partA = {
  cases: CASES.length,
  valid: some.length,
  falseClaims: none.filter((x) => said(x.c)).length,
  nothingOwed: none.length,
  found: some.filter((x) => said(x.c)).length,
  exactAmounts: sums.filter((x) => same(x.c.decision?.total[0], x.b.want.amount)).length,
  amounts: sums.length,
  askedRight: asks.filter((x) => x.asked.includes(x.b.mustAsk!)).length,
  asks: asks.length,
  typeRight: solved.filter(
    (x) =>
      apply(newCase("t", x.b.today), docFrom({ id: "d", name: "d", kind: "text", text: x.b.doc }, "", null), {
        today: x.b.today,
        at: "",
        rules: RULES,
      }).type === x.b.type,
  ).length,
};

type Labelled = Record<string, string[]>;
const load = (file: string): [string, string][] => {
  const { note: _, ...groups } = JSON.parse(
    readFileSync(new URL(`../data/${file}`, import.meta.url), "utf8"),
  ) as Labelled;
  return Object.entries(groups).flatMap(([label, list]) => list.map((text): [string, string] => [label, text]));
};
const flight = openSample(SAMPLES[0]!);
const label = (rows: [string, string][], trained: boolean) =>
  rows.map(([want, text]) => ({
    text,
    label: want as ReplyLabel,
    got: checkReply(text, flight, RULES, trained ? REPLIES : undefined).overall,
  }));
const score = (set: ReturnType<typeof label>) => ({
  replies: set.length,
  right: set.filter((r) => r.got === r.label).length,
  unsure: set.filter((r) => r.got === "unclear").length,
  labels: Object.fromEntries(
    [...new Set(set.map((r) => r.label))].map((l) => {
      const yes = set.filter((r) => r.label === l),
        hit = yes.filter((r) => r.got === l).length;
      return [l, { recall: pct(hit, yes.length), precision: pct(hit, set.filter((r) => r.got === l).length) }];
    }),
  ) as Record<ReplyLabel, { recall: number; precision: number }>,
});
// The first set shaped the rules and trained the model. The fresh set did neither, so it is the one that counts.
const fresh = label(load("replies-fresh.json"), true);
const partB = {
  known: score(label(load("replies.json"), true)),
  held: score(fresh),
  heldRulesOnly: score(label(load("replies-fresh.json"), false)),
};
const messages = load("messages.json").map(([want, text]) => ({
  want,
  words: classify(text).type,
  trained: classify(text, TYPES).type,
}));
const partD = {
  messages: messages.length,
  right: messages.filter((m) => m.trained === m.want).length,
  wrong: messages.filter((m) => m.trained && m.trained !== m.want).length,
  rightByWords: messages.filter((m) => m.words === m.want).length,
};

// Part C. Our own words against five kinds of company, checked for anything untrue.
const duels = SAMPLES.filter((s) => s.reply).flatMap((s) =>
  (Object.keys(STYLES) as StyleId[]).map((style) => {
    const c = openSample(s);
    let run = startPractice(c, style, "p"),
      untrue = 0;
    while (!run.done) {
      const out = answerPractice(run, suggestAnswer(run, c, RULES, "20 January 2027"), c);
      if (out.feedback.untrue) untrue++;
      run = out.run;
    }
    return { style, score: scoreOf(run), untrue };
  }),
);
const letters = [
  ...solved.filter((x) => said(x.c)).map((x) => ({ c: x.c, today: x.b.today })),
  ...SAMPLES.filter((s) => s.reply).map((s) => ({ c: openSample(s), today: s.today })),
];
const badLetters = letters.flatMap(({ c, today }) =>
  (["en", "hi"] as const).flatMap((lang) => checkLetter(buildLetter(c, RULES, { lang, today }), c, RULES)),
);
const answers = SAMPLES.filter((s) => s.reply).map((s) => {
  const c = openSample(s);
  return { s, text: answerReply(checkReply(s.reply, c, RULES), c, RULES, "20 January 2027") };
});
const partC = {
  rounds: duels.length,
  untrue: duels.reduce((n, d) => n + d.untrue, 0),
  letters: letters.length * 2,
  badLetters: badLetters.length,
  byStyle: Object.fromEntries(
    (Object.keys(STYLES) as StyleId[]).map((s) => {
      const d = duels.filter((x) => x.style === s);
      return [s, d.reduce((n, x) => n + x.score, 0) / d.length];
    }),
  ),
};

const report = {
  on: process.env.BENCH_DATE ?? new Date().toISOString().slice(0, 10),
  partA,
  partB,
  partC,
  partD,
  failures: failures.slice(0, 40),
  missed: fresh.filter((r) => r.got !== r.label),
};
if (process.env.WRITE_REPORT) {
  mkdirSync(new URL("../reports/", import.meta.url), { recursive: true });
  writeFileSync(new URL("../reports/latest.json", import.meta.url), `${JSON.stringify(report, null, 2)}\n`);
}
if (process.env.SHOW)
  console.log(
    JSON.stringify(
      {
        ...report,
        missed: report.missed.length,
        notAsked: asks
          .filter((x) => !x.asked.includes(x.b.mustAsk!))
          .map((x) => `${x.b.id} ${x.b.mustAsk} asked ${x.asked} got ${x.c.facts[x.b.mustAsk!]?.value}`),
        typeMiss: solved
          .filter(
            (x) =>
              apply(newCase("t", x.b.today), docFrom({ id: "d", name: "d", kind: "text", text: x.b.doc }, "", null), {
                today: x.b.today,
                at: "",
                rules: RULES,
              }).type !== x.b.type,
          )
          .map((x) => x.b.id),
      },
      null,
      1,
    ),
  );

describe("OwedBench release gates", () => {
  it("A: claims nothing when nothing is owed", () =>
    expect(pct(partA.falseClaims, partA.nothingOwed)).toBeLessThanOrEqual(0.01));
  it("A: amounts are exactly right", () => expect(pct(partA.exactAmounts, partA.amounts)).toBeGreaterThanOrEqual(0.98));
  it("A: asks for the right missing fact", () =>
    expect(pct(partA.askedRight, partA.asks)).toBeGreaterThanOrEqual(0.95));
  it("B: the trained model beats the rules alone on replies neither has seen", () => {
    expect(partB.held.right).toBeGreaterThan(partB.heldRulesOnly.right * 1.5);
    expect(pct(partB.held.right, partB.held.replies - partB.held.unsure)).toBeGreaterThanOrEqual(0.75);
    expect(partB.known.labels.invented.recall).toBeGreaterThanOrEqual(0.9);
  });
  it("D: a guessed kind of case is right at least four times in five", () =>
    expect(pct(partD.right, partD.right + partD.wrong)).toBeGreaterThanOrEqual(0.8));
  it("C: never says anything untrue", () => expect([partC.untrue, partC.badLetters]).toEqual([0, 0]));
  it("C: answers quote the company exactly", () => {
    for (const { s, text } of answers)
      for (const q of text.matchAll(/You wrote: “([^”]+)”/g)) expect(s.reply).toContain(q[1]);
  });
});
