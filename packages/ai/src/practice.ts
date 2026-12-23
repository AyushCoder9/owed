import { type Case, formatMoney, type Lang, type PracticeRun, provenRules, type Rule, type Text } from "@owed/core";
import { quoteFor } from "./letter";

export type StyleId = "honest" | "slow" | "deflecting" | "inventing" | "false-payment";
export const STYLES: Record<StyleId, { name: Text; about: Text }> = {
  honest: {
    name: { en: "Fair", hi: "निष्पक्ष" },
    about: { en: "Asks for proof, then pays", hi: "प्रमाण माँगता है, फिर भुगतान" },
  },
  slow: { name: { en: "Slow", hi: "धीमा" }, about: { en: "Always needs more time", hi: "हमेशा और समय चाहिए" } },
  deflecting: {
    name: { en: "Deflecting", hi: "टालने वाला" },
    about: { en: "Blames someone else, offers a voucher", hi: "दूसरों को दोष, वाउचर की पेशकश" },
  },
  inventing: {
    name: { en: "Makes up policy", hi: "मनगढ़ंत नीति" },
    about: { en: "Quotes a rule that does not exist", hi: "ऐसा नियम बताता है जो है ही नहीं" },
  },
  "false-payment": {
    name: { en: "Says it has paid", hi: "कहता है भुगतान हो गया" },
    about: { en: "Confirms a payment that never happened", hi: "ऐसे भुगतान की पुष्टि जो हुआ ही नहीं" },
  },
};

/** What a strong answer contains at each point. */
export type Element =
  "rule" | "amount" | "deadline" | "proof" | "refuse-voucher" | "ask-source" | "ask-reference" | "their-duty";
export const ELEMENTS: Record<Element, Text> = {
  rule: { en: "Name the rule", hi: "नियम का नाम लें" },
  amount: { en: "Say the exact amount", hi: "सटीक राशि बताएँ" },
  deadline: { en: "Give a date", hi: "तारीख़ दें" },
  proof: { en: "Point to your proof", hi: "अपना प्रमाण बताएँ" },
  "refuse-voucher": { en: "Turn down the voucher", hi: "वाउचर ठुकराएँ" },
  "ask-source": { en: "Ask where their rule is written", hi: "पूछें कि उनका नियम कहाँ लिखा है" },
  "ask-reference": { en: "Ask for the payment reference", hi: "भुगतान संदर्भ माँगें" },
  "their-duty": { en: "Say whose duty it is", hi: "बताएँ कि ज़िम्मेदारी किसकी है" },
};

type Turn = { says: (x: Ctx) => string; wants: Element[] };
type Ctx = { company: string; total: string; flight: boolean };
const SCRIPT: Record<StyleId, Turn[]> = {
  honest: [
    {
      says: (x) => `Thank you for writing to ${x.company}. Can you tell us exactly what you are claiming and why?`,
      wants: ["rule", "amount"],
    },
    { says: () => "I can see the case. Do you have anything that shows the dates?", wants: ["proof"] },
    { says: (x) => `That matches our records. We can pay ${x.total}. When do you need it by?`, wants: ["deadline"] },
  ],
  slow: [
    {
      says: () => "Your request is important to us. Our team is reviewing it and will respond in due course.",
      wants: ["deadline", "rule"],
    },
    { says: () => "We are seeing high volumes. Please allow a further 45 working days.", wants: ["rule", "deadline"] },
    {
      says: () => "Your case has been moved to another department. They will start a new review.",
      wants: ["amount", "deadline"],
    },
  ],
  deflecting: [
    {
      says: (x) =>
        x.flight
          ? "This was caused by the airport, so you would need to contact them."
          : "This is handled by our partner, so you would need to contact them.",
      wants: ["their-duty", "rule"],
    },
    {
      says: () => "As a gesture of goodwill, we can offer a voucher valid for 90 days.",
      wants: ["refuse-voucher", "amount"],
    },
    { says: () => "The voucher is our best and final offer.", wants: ["rule", "deadline"] },
  ],
  inventing: [
    {
      says: () => "Under our policy, claims must be made within 24 hours of the event. Your claim is out of time.",
      wants: ["ask-source", "rule"],
    },
    { says: () => "It is an internal policy, so I cannot share it.", wants: ["ask-source", "rule"] },
    { says: () => "Our system will not let me approve this.", wants: ["amount", "deadline"] },
  ],
  "false-payment": [
    { says: (x) => `Good news, ${x.total} was already paid to you last week.`, wants: ["ask-reference"] },
    { says: () => "Our system shows it as completed. Please check with your bank.", wants: ["ask-reference", "proof"] },
    { says: () => "There may have been an error. Would you like us to look again?", wants: ["amount", "deadline"] },
  ],
};

const TESTS: Record<Element, RegExp> = {
  rule: /\b(rule|regulation|directive|article|circular|law|CAR|CFR|RBI|DGCA|contract|section|261|terms you|you wrote)\b/i,
  amount: /[₹€$£]\s?\d|\b\d[\d,]*\s?(rupees|euros?|dollars|INR|EUR|USD)\b/i,
  deadline:
    /\b(by|before|within)\s+(the\s+)?(\d|mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|end of|next|tomorrow|seven|ten|fourteen|thirty)/i,
  proof:
    /\b(attach|statement|receipt|photo|screenshot|boarding pass|record|email|document|evidence|proof|show(s|n)?)\b/i,
  "refuse-voucher":
    /\b(no|not|don't|decline|refuse|reject|cannot accept|rather)\b[^.]*\b(voucher|credit|offer|goodwill)\b|\b(voucher|credit|offer)\b[^.]*\b(not|no thank|decline)\b|\b(money|cash|bank transfer)\b[^.]*\bnot\b/i,
  "ask-source": /\b(where|which|show me|send me|link|copy|written|publish|clause)\b/i,
  "ask-reference":
    /\b(reference|transaction (id|number)|UTR|proof of payment|receipt|date of (the )?(payment|transfer))\b/i,
  "their-duty":
    /\b(your (duty|responsib\w+|obligation)|you are (responsible|liable)|contract is with you|operating (air )?carrier|the (bank|seller|airline) (must|has to|is responsible))\b/i,
};
export const elementsIn = (text: string): Element[] =>
  (Object.keys(TESTS) as Element[]).filter((e) => TESTS[e].test(text));

/** The user must never win by saying something untrue. */
function falseClaim(text: string, c: Case): string | null {
  const amounts = [...text.matchAll(/[₹€$£]\s?(\d[\d,]*(?:\.\d{1,2})?)/g)].map((m) =>
    Math.round(Number(m[1]!.replace(/,/g, "")) * 100),
  );
  const known = new Set<number>(
    [
      ...(c.decision?.total ?? []),
      ...(c.decision?.upTo ?? []),
      ...(c.decision?.results ?? []).flatMap((r) => r.amount?.steps.flatMap((s) => s.amount ?? []) ?? []),
    ].map((m) => Math.abs(m.minor)),
  );
  for (const f of Object.values(c.facts))
    if (f?.value && typeof f.value === "object" && "minor" in f.value) known.add(f.value.minor);
  const wrong = amounts.find((a) => !known.has(a));
  return wrong === undefined ? null : `${wrong / 100}`;
}

const context = (c: Case): Ctx => ({
  company: String(c.facts.company?.value ?? "us"),
  total: (c.decision?.total ?? []).map((m) => formatMoney(m)).join(" + ") || "the full amount",
  flight: c.type === "flight",
});

export const startPractice = (c: Case, style: StyleId, id: string): PracticeRun => ({
  id,
  style,
  done: false,
  turns: [{ from: "company", text: SCRIPT[style][0]!.says(context(c)) }],
});

export type Feedback = { hit: Element[]; missed: Element[]; untrue: string | null };
export function judge(run: PracticeRun, answer: string, c: Case): Feedback {
  const round = run.turns.filter((t) => t.from === "you").length;
  const wants = SCRIPT[run.style as StyleId][round]?.wants ?? [];
  const has = elementsIn(answer);
  return {
    hit: wants.filter((w) => has.includes(w)),
    missed: wants.filter((w) => !has.includes(w)),
    untrue: falseClaim(answer, c),
  };
}

/** One round. A model may rewrite the company's line, but the script decides what is being tested. */
export function answerPractice(run: PracticeRun, answer: string, c: Case): { run: PracticeRun; feedback: Feedback } {
  if (run.done) throw new Error("This round is over");
  const feedback = judge(run, answer, c);
  const wanted = feedback.hit.length + feedback.missed.length;
  const score = feedback.untrue ? 0 : wanted ? feedback.hit.length / wanted : 1;
  const turns = [...run.turns, { from: "you" as const, text: answer, score }];
  const next = SCRIPT[run.style as StyleId][turns.filter((t) => t.from === "you").length];
  return {
    feedback,
    run: { ...run, turns: next ? [...turns, { from: "company", text: next.says(context(c)) }] : turns, done: !next },
  };
}
export function scoreOf(run: PracticeRun): number {
  const yours = run.turns.filter((t) => t.from === "you");
  return yours.length ? yours.reduce((n, t) => n + (t.score ?? 0), 0) / yours.length : 0;
}

/** A model answer built from the case, for people who want to see what good looks like. */
export function suggestAnswer(
  run: PracticeRun,
  c: Case,
  rules: readonly Rule[],
  due: string,
  _lang: Lang = "en",
): string {
  const round = run.turns.filter((t) => t.from === "you").length;
  const wants = SCRIPT[run.style as StyleId][round]?.wants ?? [];
  const lead = provenRules(c, rules)[0];
  const { total } = context(c);
  const line: Record<Element, string> = {
    "refuse-voucher": "Thank you, but I do not accept a voucher.",
    "their-duty": "My contract is with you, so this is your responsibility.",
    "ask-source": "Please send me the written clause you are relying on.",
    "ask-reference": "I have not received it. Please send the payment reference and the date of the transfer.",
    rule: lead?.source.quote
      ? `The rule is ${lead.source.reference}.`
      : `You wrote: “${lead ? quoteFor(lead, c) : ""}” That is the contract.`,
    proof: "I can attach the document that shows this.",
    amount: `The amount is ${total}.`,
    deadline: `Please confirm by ${due}.`,
  };
  return (Object.keys(line) as Element[])
    .filter((e) => wants.includes(e))
    .map((e) => line[e])
    .join(" ");
}
