import {
  type Case,
  formatMoney,
  guess,
  locate,
  type Money,
  parseMoney,
  provenRules,
  type Rule,
  type Text,
  type TextModel,
} from "@owed/core";
import { POLICIES, type Policy } from "@owed/rules";
import { quoteFor } from "./letter";

export type ReplyLabel =
  "accepted" | "partial" | "asks-info" | "dodge" | "contradicts" | "invented" | "unproven-payment";
export const LABELS: Record<ReplyLabel, Text> = {
  accepted: { en: "They agree to pay", hi: "वे भुगतान को राज़ी हैं" },
  partial: { en: "They offer less", hi: "वे कम दे रहे हैं" },
  "asks-info": { en: "They need something", hi: "उन्हें कुछ चाहिए" },
  dodge: { en: "They avoid the question", hi: "वे सवाल टाल रहे हैं" },
  contradicts: { en: "This goes against the rule", hi: "यह नियम के ख़िलाफ़ है" },
  invented: { en: "We cannot find this policy", hi: "यह नीति हमें नहीं मिली" },
  "unproven-payment": { en: "They say they paid", hi: "वे कहते हैं भुगतान हो गया" },
};
export type Flag = {
  label: ReplyLabel;
  /** Their exact words, with their position in the reply. */
  start: number;
  end: number;
  quote: string;
  /** The rule or stored policy it is checked against. */
  against: { quote: string; from: string; url: string } | null;
  say: Text;
  /** Set when the trained model labelled this, not an exact rule. The screen says so. */
  guessed?: true;
};
export type ReplyCheck = { overall: ReplyLabel | "unclear"; flags: Flag[] };

const sentences = (text: string) =>
  [...text.matchAll(/[^.!?\n]+[.!?]*/g)]
    .map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }))
    .filter((s) => /\w{2}/.test(s.text));

const PAID =
  "(?:paid|credited|refunded|transferred|sent|released|issued|processed|completed?|settled|posted|returned|made|reversed)";
const MONEY = "(?:refund|payment|money|compensation|amount|sum|credit|transfer|reversal|claim|you|account|this)";
/** What companies tend to write, grouped by what it means for the claim. */
const SAYS = {
  policy:
    /\b(polic(y|ies)|(our|the|internal) (terms|guidelines|rules)|terms and conditions|conditions of carriage|company rules|guidelines)\b/i,
  technical:
    /\b(technical|mechanical) (issue|fault|problem|defect|reason|failure)|\b(maintenance|crew shortage)\b|\b(defect|fault) (in|that|was)\b/i,
  denies:
    /\bnot (be )?(entitled|eligible|liable|qualif\w+)|\b(claim|request)\b[^.]*\b(rejected|refused|declined|fails|denied)\b|\b(reject|decline|refuse)\b[^.]*\b(claim|request)\b|\bno (legal basis|compensation)|\b(do|does|did) not (pay|cover|qualify)|\bowe (you )?nothing|nothing is payable|\bonly (due|payable|paid) (for|when|if)|extraordinary circumstance/i,
  offersLess:
    /\b(vouchers?|coupons?|goodwill|bonus|points|miles|loyalty|store credit|credit note|wallet|complimentary|upgrade|waive|half|partial|final offer|full and final|most we can|taxes only|instead of (cash|money)|credits)\b|\d\s?% (off|refund)|\brefund\b[^.]*\bbut not\b/i,
  alreadyPaid: new RegExp(`\\b(?:was|were|been|has|have|is|already)\\b[^.]*\\b${PAID}\\b`, "i"),
  future: /\b(will|shall|'ll|once|when|if|being|going to|expect|yet to)\b/i,
  asks: /\b(please|kindly|could you|can you|would you)\b[^.?]*\b(send|share|provide|confirm|attach|upload|fill|resend|let us know|tell us|reply)\b|\bwe('d| would)? (need|require)\b|\bwe are missing\b|\b(what|which) (is|was|are) your\b|\bneed (the|your|a)\b/i,
  agrees: new RegExp(
    `\\b(?:will|shall|'ll|agreed?|accept(?:ed)?|approved|happy to|glad to|in your favou?r|successful|you are right)\\b[^.]*\\b(?:pay|paid|refund(?:ed)?|credit(?:ed)?|transfer(?:red)?|${MONEY.slice(3, -1)})\\b|\\b(?:claim|refund|compensation|request)\\b[^.]*\\b(?:approved|accepted|successful)\\b|\\b(?:in your favou?r|sending the full)\\b`,
    "i",
  ),
  negative: /\b(not|unable|cannot|no longer|regret|unfortunately|never|nothing)\b|n't\b/i,
  money: /\b(refund|compensat\w*|pay\w*|claim|liab\w*|owe)\b/i,
  sendsAway:
    /\b(contact (them|the)|reach out to|raise (it|this) with|speak to|open a new|deal with this|handled by|seller is responsible|check with your)\b/i,
  stalls:
    /\b(due course|as soon as possible|high volumes?|working on it|under review|look(ing)? into|patience|escalated|revert|shortly|earliest|\d+ (working|business) days|get back to you|relevant team|noted your)\b/i,
};
const TECHNICAL = {
  quote:
    "a technical problem in an aircraft which leads to the cancellation or delay of a flight is not covered by the concept of ‘extraordinary circumstances’",
  from: "Court of Justice, C-402/07 Sturgeon",
  url: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:62007CJ0402",
};
const SAY = {
  ask: {
    en: "Ask for the written clause and the date it was published.",
    hi: "लिखित नियम और उसके प्रकाशन की तारीख़ माँगें।",
  },
  pay: {
    en: "Ask for the payment reference and date. Mark it settled only when you see the money.",
    hi: "भुगतान संदर्भ और तारीख़ माँगें। पैसा दिखने पर ही निपटा मानें।",
  },
  date: { en: "Give one date and ask for a yes or no by then.", hi: "एक तारीख़ दें और तब तक हाँ या ना माँगें।" },
  hold: {
    en: "Repeat the full amount and the rule. You can refuse a voucher.",
    hi: "पूरी राशि और नियम दोहराएँ। आप वाउचर ठुकरा सकते हैं।",
  },
  send: { en: "Send what they asked for, and nothing more.", hi: "जो माँगा है वही भेजें, उससे ज़्यादा नहीं।" },
  rule: { en: "Quote the rule back to them.", hi: "उन्हें नियम का उद्धरण दें।" },
  good: { en: "Keep this message. Mark it settled when the money arrives.", hi: "यह संदेश सँभालें। पैसा आने पर निपटा मानें।" },
} satisfies Record<string, Text>;

type Against = Flag["against"];
const policyOf = (held: readonly Policy[], law: Against): Against =>
  held[0] ? { quote: held[0].quote, from: `${held[0].company}, ${held[0].clause}`, url: held[0].url } : law;
/** What to show and suggest for each label. */
const EXPLAIN: Record<ReplyLabel, (law: Against, held: readonly Policy[]) => { say: Text; against: Against }> = {
  accepted: () => ({ say: SAY.good, against: null }),
  partial: (law) => ({ say: SAY.hold, against: law }),
  "asks-info": () => ({ say: SAY.send, against: null }),
  dodge: () => ({ say: SAY.date, against: null }),
  contradicts: (law) => ({ say: SAY.rule, against: law }),
  invented: (law, held) => ({ say: SAY.ask, against: policyOf(held, law) }),
  "unproven-payment": () => ({ say: SAY.pay, against: null }),
};
/**
 * Labels a company's reply. Each label quotes their words, and the rule or policy when there is one.
 * Exact rules go first. A trained model, when given, reads the sentences they don't recognise.
 */
export function checkReply(reply: string, c: Case, rules: readonly Rule[], model?: TextModel): ReplyCheck {
  const lead = provenRules(c, rules)[0],
    lead261 = lead?.id.startsWith("eu.261") ?? false;
  const law = lead
    ? { quote: quoteFor(lead, c), from: `${lead.source.publisher}, ${lead.source.reference}`, url: lead.source.url }
    : null;
  const owed = c.decision?.total ?? [];
  const company = String(c.facts.company?.value ?? "").toLowerCase();
  const held = POLICIES.filter((p) => p.company.toLowerCase() === company);
  const flags: Flag[] = [];

  for (const s of sentences(reply)) {
    const t = s.text,
      lead = t.length - t.trimStart().length;
    const add = (label: ReplyLabel, say: Text, against: Flag["against"] = null) =>
      flags.push({ label, start: s.start + lead, end: s.end, quote: t.trim(), against, say });
    const amounts = [...t.matchAll(/(?:₹|Rs\.?|INR|€|EUR|\$|USD|£)\s?\d[\d,.]*/gi)]
      .map((m) => parseMoney(m[0]))
      .filter((m): m is Money => m !== null);
    const less = amounts.some((m) => owed.some((o) => o.currency === m.currency && m.minor < o.minor));

    // Strongest signal first. A made-up policy often also offers a voucher, and the policy is what matters.
    if (SAYS.policy.test(t) && !/privacy policy/i.test(t)) {
      const words = new Set(t.toLowerCase().match(/[a-z]{4,}/g) ?? []);
      const match = held.find(
        (p) => (p.quote.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => words.has(w)).length >= 4,
      );
      if (match) add("contradicts", SAY.rule, law);
      else add("invented", SAY.ask, policyOf(held, law));
    } else if (c.type === "flight" && lead261 && SAYS.technical.test(t)) add("contradicts", SAY.rule, TECHNICAL);
    else if (SAYS.denies.test(t)) add("contradicts", SAY.rule, law);
    else if (SAYS.offersLess.test(t) || (less && !SAYS.negative.test(t))) add("partial", SAY.hold, law);
    else if (SAYS.alreadyPaid.test(t) && !SAYS.future.test(t) && !SAYS.negative.test(t))
      add("unproven-payment", SAY.pay);
    else if (SAYS.asks.test(t) && !SAYS.sendsAway.test(t)) add("asks-info", SAY.send);
    else if (SAYS.agrees.test(t) && !SAYS.negative.test(t) && !SAYS.sendsAway.test(t)) add("accepted", SAY.good);
    else if (SAYS.negative.test(t) && SAYS.money.test(t)) add("contradicts", SAY.rule, law);
    else if (SAYS.sendsAway.test(t) || SAYS.stalls.test(t)) add("dodge", SAY.date);
  }
  const settled = flags.some((f) => f.label !== "dodge");
  if (model && !settled) {
    const read = sentences(reply)
      .map((s) => ({ ...s, start: s.start + s.text.length - s.text.trimStart().length, quote: s.text.trim() }))
      .filter((s) => s.quote.split(/\s+/).length > 2 && !flags.some((f) => f.start === s.start))
      .map((s) => ({ ...s, ...guess(model, s.quote) }));
    for (const s of read) {
      const label = s.label as ReplyLabel;
      if (label !== "dodge" && s.sure >= model.limit)
        flags.push({ ...EXPLAIN[label](law, held), label, start: s.start, end: s.end, quote: s.quote, guessed: true });
    }
    // With nothing better in the whole message, polite words that avoid the claim are the answer.
    const [polite] = read.filter((s) => s.label === "dodge").sort((a, b) => b.sure - a.sure);
    if (flags.length === 0 && polite && polite.sure >= model.limit)
      flags.push({
        ...EXPLAIN.dodge(law, held),
        label: "dodge",
        start: polite.start,
        end: polite.end,
        quote: polite.quote,
        guessed: true,
      });
  } else if (flags.length === 0 && reply.trim().length > 25) {
    // Without the model, a message with no yes, no or question in it counts as avoiding the claim.
    const longest = sentences(reply).sort((a, b) => b.text.length - a.text.length)[0];
    if (longest) {
      const lead = longest.text.length - longest.text.trimStart().length;
      flags.push({
        ...EXPLAIN.dodge(law, held),
        label: "dodge",
        start: longest.start + lead,
        end: longest.end,
        quote: longest.text.trim(),
      });
    }
  }
  flags.sort((a, b) => a.start - b.start);
  const order: ReplyLabel[] = [
    "invented",
    "contradicts",
    "unproven-payment",
    "partial",
    "asks-info",
    "accepted",
    "dodge",
  ];
  return { overall: order.find((l) => flags.some((f) => f.label === l)) ?? "unclear", flags };
}

/** Builds a check from one labelled quote, for replies that a larger model had to read. The quote must be theirs. */
export function flagFrom(
  reply: string,
  label: ReplyLabel,
  quote: string,
  c: Case,
  rules: readonly Rule[],
): Flag | null {
  const at = locate(reply, quote);
  if (!at) return null;
  const lead = provenRules(c, rules)[0];
  const law = lead
    ? { quote: quoteFor(lead, c), from: `${lead.source.publisher}, ${lead.source.reference}`, url: lead.source.url }
    : null;
  const company = String(c.facts.company?.value ?? "").toLowerCase();
  const held = POLICIES.filter((p) => p.company.toLowerCase() === company);
  return { ...EXPLAIN[label](law, held), label, ...at, quote: reply.slice(at.start, at.end), guessed: true };
}

/** A follow-up that answers the reply point by point, from the same checked sources. */
export function answerReply(check: ReplyCheck, c: Case, rules: readonly Rule[], due: string): string {
  const lead = provenRules(c, rules)[0];
  const total = (c.decision?.total ?? []).map((m) => formatMoney(m)).join(" + ");
  const parts = ["Thank you for your reply."];
  for (const f of check.flags) {
    const theirs = `You wrote: “${f.quote}”`;
    if (f.label === "invented")
      parts.push(
        `${theirs} Please send me the written clause and the date it was published. I could not find it in your terms.`,
      );
    if (f.label === "contradicts" && f.against)
      parts.push(`${theirs} The rule says: “${f.against.quote}” (${f.against.from}).`);
    if (f.label === "unproven-payment")
      parts.push(`${theirs} I have not received it. Please send the payment reference and the date.`);
    if (f.label === "partial") parts.push(`${theirs} I do not accept that in place of what is due.`);
    if (f.label === "dodge") parts.push(`${theirs} That does not answer my claim.`);
  }
  if (check.overall === "asks-info") parts.push("I have attached what you asked for.");
  if (lead && total && check.overall !== "accepted")
    parts.push(`The amount due is ${total}, under ${lead.source.reference}.`);
  parts.push(
    check.overall === "accepted"
      ? "Please confirm the payment reference once it is sent."
      : `Please pay, or give me your final answer in writing, by ${due}.`,
  );
  return parts.join("\n\n");
}
