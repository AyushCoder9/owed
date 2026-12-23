import {
  answerPractice,
  answerReply,
  buildLetter,
  callScript,
  checkLetter,
  checkReply,
  elementsIn,
  findWeaknesses,
  letterText,
  mailLink,
  STYLES,
  type StyleId,
  scoreOf,
  startPractice,
  suggestAnswer,
} from "@owed/ai";
import {
  type Action,
  addDays,
  apply,
  type Case,
  canDo,
  decidingFacts,
  eur,
  evidence,
  type FactKey,
  findSubscriptions,
  inr,
  NotAllowed,
  newCase,
  nextStep,
  perYear,
  readStatement,
  sameEvent,
  whoseTurn,
} from "@owed/core";
import { RULES } from "@owed/rules";
import { describe, expect, it } from "vitest";
import { COURIER_RECEIPT, docFrom, openSample, SAMPLES, STATEMENT } from "../src";

const get = (id: string) => SAMPLES.find((s) => s.id === id)!;
const ctx = (today: string) => ({ today, at: `${today}T09:00:00.000Z`, rules: RULES });
const run = (c: Case, today: string, ...actions: Action[]) => actions.reduce((x, a) => apply(x, a, ctx(today)), c);

describe("each sample reaches the right answer from its own document", () => {
  it.each([
    ["flight", "owed", [eur(400)]],
    ["upi", "owed", [inr(700)]],
    ["food", "owed", [inr(230)]],
    ["refund", "owed", [eur(129)]],
    ["invoice", "owed", [eur(1840)]],
    ["nothing", "not-owed", []],
  ] as const)("%s: %s", (id, verdict, total) => {
    const c = openSample(get(id));
    expect(c.decision).toMatchObject({ verdict, total });
    expect(c.decision?.ask).toBeNull();
  });
  it.each(SAMPLES.map((s) => [s.id, s] as const))(
    "%s: every fact read from a document points at its own words",
    (_, s) => {
      const c = openSample(s);
      const read = Object.values(c.facts).filter((f) => f.by === "document");
      expect(read.length).toBeGreaterThanOrEqual(4);
      for (const f of read) {
        const doc = c.docs.find((d) => d.id === f.span?.docId)!;
        expect(doc.text.slice(f.span!.start, f.span!.end)).toBe(f.span!.quote);
      }
    },
  );
});

describe("letters", () => {
  const owed = SAMPLES.filter((s) => s.id !== "nothing");
  for (const lang of ["en", "hi"] as const) {
    it.each(owed.map((s) => [s.id, s] as const))(`%s in ${lang} passes its own check`, (_, s) => {
      const c = openSample(s);
      const letter = buildLetter(c, RULES, { lang, today: s.today, name: "Asha Rao" });
      expect(checkLetter(letter, c, RULES)).toEqual([]);
      expect(letterText(letter)).toContain("Asha Rao");
      expect(letter.blocks.some((b) => b.kind === "quote")).toBe(true);
    });
  }
  const s = get("flight"),
    c = openSample(s),
    letter = buildLetter(c, RULES, { lang: "en", today: s.today });
  const edit = (from: string, to: string) =>
    checkLetter(
      { ...letter, blocks: letter.blocks.map((b) => ({ ...b, text: b.text.replace(from, to) })) },
      c,
      RULES,
    ).map((p) => p.kind);
  it("catches a changed quote", () =>
    expect(edit("three hours or more", "two hours or more")).toEqual(["changed-quote"]));
  it("catches an amount we cannot support", () => expect(edit("€400", "€900")).toContain("wrong-amount"));
  it("catches a threat", () => expect(edit("Yours faithfully", "Pay or I call the police")).toEqual(["threat"]));
  it("catches invented words in quotation marks", () =>
    expect(edit("I have kept", "You said “we always pay double for delays”. I have kept")).toEqual(["unknown-quote"]));
  it("goes into a mail link whole", () =>
    expect(decodeURIComponent(mailLink(letter, "care@example.com"))).toContain("Please pay by"));
  it("has a call script", () => expect(callScript(c, RULES).join(" ")).toContain("€400"));
  it("refuses to write without a proven rule", () =>
    expect(() => buildLetter(openSample(get("nothing")), RULES, { lang: "en", today: s.today })).toThrow());
});

describe("practice", () => {
  const s = get("flight"),
    c = openSample(s);
  it.each(Object.keys(STYLES) as StyleId[])("%s: the suggested answers win every round", (style) => {
    let r = startPractice(c, style, "p1");
    for (let i = 0; i < 3; i++) {
      const out = answerPractice(r, suggestAnswer(r, c, RULES, "24 December 2026"), c);
      expect(out.feedback).toMatchObject({ missed: [], untrue: null });
      r = out.run;
    }
    expect(r.done).toBe(true);
    expect(scoreOf(r)).toBe(1);
    expect(() => answerPractice(r, "more", c)).toThrow();
  });
  it("gives nothing for a weak answer", () =>
    expect(answerPractice(startPractice(c, "honest", "p"), "please help me", c).feedback.hit).toEqual([]));
  it("never rewards a made-up amount", () => {
    const out = answerPractice(startPractice(c, "honest", "p"), "The regulation says you owe me €5,000", c);
    expect(out.feedback.untrue).toBe("5000");
    expect(out.run.turns[1]?.score).toBe(0);
  });
  it("notices a refused voucher", () => expect(elementsIn("I do not want a voucher")).toContain("refuse-voucher"));
});

describe("reply checker", () => {
  const labels = (id: string) => {
    const s = get(id);
    return checkReply(s.reply, openSample(s), RULES);
  };
  it("flight: a technical fault is not an excuse, and a voucher is not money", () => {
    const r = labels("flight");
    expect(r.flags.map((f) => f.label)).toEqual(["contradicts", "partial"]);
    expect(r.flags[0]?.against?.quote).toContain("technical problem");
  });
  it("bank: an unproven payment and a made-up deadline", () =>
    expect(labels("upi").flags.map((f) => f.label)).toEqual(["unproven-payment", "invented"]));
  it("food: dodges, invents and offers less", () =>
    expect(labels("food").flags.map((f) => f.label)).toEqual(["dodge", "invented", "partial"]));
  it("invoice: half is not enough", () => expect(labels("invoice").overall).toBe("partial"));
  it("always quotes their exact words", () => {
    for (const s of SAMPLES)
      for (const f of checkReply(s.reply, openSample(s), RULES).flags)
        expect(s.reply.slice(f.start, f.end)).toBe(f.quote);
  });
  it.each([
    ["We have approved your claim and will pay €400 by bank transfer.", "accepted"],
    ["Please send a copy of your boarding pass.", "asks-info"],
    ["We regret that you are not eligible for compensation.", "contradicts"],
    ["Hello.", "unclear"],
  ])("%s", (text, label) => expect(checkReply(text, openSample(get("flight")), RULES).overall).toBe(label));
  it("answers each point", () => {
    const s = get("upi"),
      c = openSample(s);
    const text = answerReply(checkReply(s.reply, c, RULES), c, RULES, "20 December 2026");
    expect(text).toContain("payment reference");
    expect(text).toContain("written clause");
    expect(text).toContain("₹700");
  });
});

describe("the life of a case", () => {
  const s = get("refund");
  const open = openSample(s);
  const send = (c: Case, on: string) =>
    run(c, on, { type: "approve" }, { type: "sent", channel: "email", text: "letter" });
  it("goes from claim to reminder to regulator over 45 days", () => {
    expect([whoseTurn(open, s.today), nextStep(open, s.today).step]).toEqual(["yours", "write"]);
    const sent = send(open, s.today);
    expect(nextStep(sent, s.today)).toEqual({ step: "wait", on: "2026-12-18" });
    expect(whoseTurn(sent, "2026-12-18")).toBe("theirs");
    expect([whoseTurn(sent, "2026-12-19"), nextStep(sent, "2026-12-19").step]).toEqual(["yours", "remind"]);
    const reminded = run(sent, "2026-12-19", { type: "reminded", text: "reminder" });
    expect(nextStep(reminded, "2026-12-26").step).toBe("wait");
    expect(nextStep(reminded, "2026-12-27").step).toBe("escalate");
    const up = run(reminded, "2026-12-27", { type: "escalate" });
    expect([whoseTurn(up, "2027-01-18"), nextStep(up, "2027-01-18").step]).toEqual(["theirs", "wait"]);
    const paid = run(up, addDays(s.today, 45), { type: "settle", amount: eur(129) });
    expect(whoseTurn(paid, "2027-02-01")).toBe("back");
    expect(paid.log.map((l) => l.action).slice(-5)).toEqual(["approve", "sent", "reminded", "escalate", "settle"]);
  });
  it("cannot be sent before it is approved", () => {
    expect(() => run(open, s.today, { type: "sent", channel: "email", text: "x" })).toThrow(NotAllowed);
    expect(canDo(open, "approve")).toBe(true);
  });
  it("cannot be approved when nothing is owed", () =>
    expect(() => run(openSample(get("nothing")), s.today, { type: "approve" })).toThrow(NotAllowed));
  it("keeps the old value when a fact is corrected, and drops the letter", () => {
    const withLetter = run(open, s.today, {
      type: "save-letter",
      letter: buildLetter(open, RULES, { lang: "en", today: s.today }),
    });
    const c = run(withLetter, s.today, { type: "set-fact", key: "shop.price", value: eur(99) });
    expect(c.history.at(-1)).toMatchObject({ key: "shop.price", fact: { value: eur(129) } });
    expect([c.decision?.total, c.letter]).toEqual([[eur(99)], null]);
  });
  it("lets the user's word outrank a later reading", () => {
    const c = run(
      open,
      s.today,
      { type: "set-fact", key: "shop.price", value: eur(99) },
      docFrom({ ...s.docs[0]!, id: "again" }, "", "refund"),
    );
    expect(c.facts["shop.price"]?.value).toEqual(eur(99));
  });
  it("throws away a fact with no words behind it", () => {
    const doc = { id: "x", name: "x", kind: "text" as const, text: "hello", addedAt: "" };
    const c = run(newCase("n", s.today), s.today, {
      type: "add-doc",
      doc,
      caseType: "refund",
      facts: [
        { key: "shop.price", value: eur(1), start: 90, end: 95 },
        { key: "shop.online", value: "maybe", start: 0, end: 5 },
      ],
    });
    expect(c.facts).toEqual({});
  });
  it("refuses a value of the wrong kind", () =>
    expect(() => run(open, s.today, { type: "set-fact", key: "shop.price", value: "lots" })).toThrow(TypeError));
  it("forgets a document's facts when it is removed", () =>
    expect(run(open, s.today, { type: "remove-doc", docId: "s-refund" }).facts["shop.price"]).toBeUndefined());
  it("shows what is missing proof, and accepts it", () => {
    const gap = evidence(open).find((e) => e.key === "shop.sentBack");
    expect(gap?.status).toBe("told");
    expect(findWeaknesses(open, RULES)[0]?.fact).toBe("shop.sentBack");
    const c = run(open, s.today, docFrom(COURIER_RECEIPT, "", "refund"), {
      type: "attach-proof",
      key: "shop.sentBack",
      docId: COURIER_RECEIPT.id,
    });
    expect(evidence(c).find((e) => e.key === "shop.sentBack")?.status).toBe("proved");
  });
  it("spots a second claim for the same event", () => {
    expect(sameEvent(open, { ...open, id: "other" })).toBe(true);
    expect(sameEvent(open, { ...openSample(get("upi")), id: "other" })).toBe(false);
    expect(sameEvent(newCase("a", s.today), newCase("b", s.today))).toBe(false);
  });
  it("can be reopened", () => {
    const c = run(send(open, s.today), s.today, { type: "close" }, { type: "reopen" });
    expect(c.state).toBe("disputed");
  });
  it("only lists facts that carry the decision", () =>
    expect(decidingFacts(open)).not.toContain("company" satisfies FactKey));
});

it("what if: under three hours the claim disappears", () => {
  const s = get("flight"),
    c = openSample(s);
  expect(run(c, s.today, { type: "set-fact", key: "flight.delay", value: 170 })).toMatchObject({
    state: "nothing-owed",
    decision: { verdict: "not-owed", total: [] },
  });
});

it("finds subscriptions, price rises and yearly renewals, but not groceries", () => {
  const subs = findSubscriptions(readStatement(STATEMENT));
  expect(subs.map((x) => [x.name, x.every, x.next])).toEqual([
    ["Cloudshelf Storage", "month", "2026-12-03"],
    ["Reelhouse Premium", "month", "2026-12-14"],
    ["Stride Fitness Annual", "year", "2026-12-28"],
  ]);
  expect(subs[1]?.roseFrom).toEqual(inr(499));
  expect(perYear(subs[1]!)).toEqual(inr(649 * 12));
});
