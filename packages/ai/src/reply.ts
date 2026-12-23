import { type Case, formatMoney, type Money, parseMoney, provenRules, type Rule, type Text } from "@owed/core";
import { POLICIES } from "@owed/rules";
import { quoteFor } from "./letter";

export type ReplyLabel = "accepted" | "partial" | "asks-info" | "dodge" | "contradicts" | "invented" | "unproven-payment";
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
  start: number; end: number; quote: string;
  /** The rule or stored policy it is checked against. */
  against: { quote: string; from: string; url: string } | null;
  say: Text;
};
export type ReplyCheck = { overall: ReplyLabel | "unclear"; flags: Flag[] };

const sentences = (text: string) => [...text.matchAll(/[^.!?\n]+[.!?]*/g)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length })).filter((s) => /\w{2}/.test(s.text));

const STURGEON = "a technical problem in an aircraft which leads to the cancellation or delay of a flight is not covered by the concept of ‘extraordinary circumstances’";
const SAY = {
  ask: { en: "Ask for the written clause and the date it was published.", hi: "लिखित नियम और उसके प्रकाशन की तारीख़ माँगें।" },
  pay: { en: "Ask for the payment reference and date. Mark it settled only when you see the money.", hi: "भुगतान संदर्भ और तारीख़ माँगें। पैसा दिखने पर ही निपटा मानें।" },
  date: { en: "Give one date and ask for a yes or no by then.", hi: "एक तारीख़ दें और तब तक हाँ या ना माँगें।" },
  hold: { en: "Repeat the full amount and the rule. You can refuse a voucher.", hi: "पूरी राशि और नियम दोहराएँ। आप वाउचर ठुकरा सकते हैं।" },
  send: { en: "Send what they asked for, and nothing more.", hi: "जो माँगा है वही भेजें, उससे ज़्यादा नहीं।" },
  rule: { en: "Quote the rule back to them.", hi: "उन्हें नियम का उद्धरण दें।" },
  good: { en: "Keep this message. Mark it settled when the money arrives.", hi: "यह संदेश सँभालें। पैसा आने पर निपटा मानें।" },
} satisfies Record<string, Text>;

/** Labels a company's reply. Each label quotes their words, and the rule or policy when there is one. */
export function checkReply(reply: string, c: Case, rules: readonly Rule[]): ReplyCheck {
  const lead = provenRules(c, rules)[0];
  const law = lead ? { quote: quoteFor(lead, c), from: `${lead.source.publisher}, ${lead.source.reference}`, url: lead.source.url } : null;
  const owed = c.decision?.total ?? [];
  const company = String(c.facts.company?.value ?? "").toLowerCase();
  const held = POLICIES.filter((p) => p.company.toLowerCase() === company);
  const flags: Flag[] = [];

  for (const s of sentences(reply)) {
    const t = s.text;
    const add = (label: ReplyLabel, say: Text, against: Flag["against"] = null) => {
      const lead = t.length - t.trimStart().length;
      flags.push({ label, start: s.start + lead, end: s.end, quote: t.trim(), against, say });
    };
    const negative = /\b(not|unable|cannot|can't|won't|no longer|decline|regret|reject(ed)?|ineligible)\b/i.test(t);
    const amounts = [...t.matchAll(/(?:₹|Rs\.?|INR|€|EUR|\$|USD|£)\s?\d[\d,.]*/gi)].map((m) => parseMoney(m[0])).filter((m): m is Money => m !== null);
    const total = (m: Money) => owed.find((o) => o.currency === m.currency);

    if (/\b(was|were|been|have|has|is)\b[^.]*\b(already )?(paid|credited|refunded|processed|completed|transferred)\b/i.test(t) && !negative && !/\b(will|shall|once|when|if)\b/i.test(t)) {
      add("unproven-payment", SAY.pay);
    } else if (/\btechnical (issue|fault|problem|defect|reason)|mechanical|maintenance\b/i.test(t) && c.type === "flight" && lead?.id.startsWith("eu.261")) {
      add("contradicts", SAY.rule, { quote: STURGEON, from: "Court of Justice, C-402/07 Sturgeon", url: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:62007CJ0402" });
    } else if (/\b(polic(y|ies)|terms( and conditions)?|as per our|our rules|guidelines)\b/i.test(t) && (negative || /\b(within|only|must|after|before|non-?refundable|final)\b/i.test(t))) {
      const words = new Set(t.toLowerCase().match(/[a-z]{4,}/g) ?? []);
      const match = held.find((p) => (p.quote.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => words.has(w)).length >= 4);
      if (match) add("contradicts", SAY.rule, law);
      else add("invented", SAY.ask, held[0] ? { quote: held[0].quote, from: `${held[0].company}, ${held[0].clause}`, url: held[0].url } : law);
    } else if (/\b(voucher|coupon|credits?|goodwill|wallet|points)\b/i.test(t) && !/credit card/i.test(t)) {
      add("partial", SAY.hold, law);
    } else if (amounts.some((m) => total(m) && m.minor < total(m)!.minor) && !negative) {
      add("partial", SAY.hold, law);
    } else if (/\b(will (be )?(pay|paid|refund(ed)?|process(ed)?|credit(ed)?|transfer(red)?)|have (approved|accepted)|(is|been) approved|agree to pay)\b/i.test(t) && !negative) {
      add("accepted", SAY.good);
    } else if (/\b(please (send|share|provide|attach|confirm|upload)|could you (send|share|provide)|we (need|require)|kindly (share|provide|send))\b/i.test(t)) {
      add("asks-info", SAY.send);
    } else if (/\b(contact|reach out to|raise (it|this) with|speak to)\b[^.]*\b(airport|bank|restaurant|seller|courier|partner|merchant|agent|them)\b/i.test(t) || (negative && /\b(refund|compensat|claim|pay|eligible|liab)/i.test(t))) {
      add(negative && law ? "contradicts" : "dodge", negative ? SAY.rule : SAY.date, law);
    } else if (/\b(due course|as soon as possible|high volumes?|working on it|being reviewed|look(ing)? into|patience|escalated to|revert|shortly|\d+ (working|business) days)\b/i.test(t)) {
      add("dodge", SAY.date);
    }
  }
  const order: ReplyLabel[] = ["invented", "contradicts", "unproven-payment", "partial", "asks-info", "accepted", "dodge"];
  return { overall: order.find((l) => flags.some((f) => f.label === l)) ?? "unclear", flags };
}

/** A follow-up that answers the reply point by point, from the same checked sources. */
export function answerReply(check: ReplyCheck, c: Case, rules: readonly Rule[], due: string): string {
  const lead = provenRules(c, rules)[0];
  const total = (c.decision?.total ?? []).map((m) => formatMoney(m)).join(" + ");
  const parts = ["Thank you for your reply."];
  for (const f of check.flags) {
    const theirs = `You wrote: “${f.quote}”`;
    if (f.label === "invented") parts.push(`${theirs} Please send me the written clause and the date it was published. I could not find it in your terms.`);
    if (f.label === "contradicts" && f.against) parts.push(`${theirs} The rule says: “${f.against.quote}” (${f.against.from}).`);
    if (f.label === "unproven-payment") parts.push(`${theirs} I have not received it. Please send the payment reference and the date.`);
    if (f.label === "partial") parts.push(`${theirs} I do not accept that in place of what is due.`);
    if (f.label === "dodge") parts.push(`${theirs} That does not answer my claim.`);
  }
  if (check.overall === "asks-info") parts.push("I have attached what you asked for.");
  if (lead && total && check.overall !== "accepted") parts.push(`The amount due is ${total}, under ${lead.source.reference}.`);
  parts.push(check.overall === "accepted" ? "Please confirm the payment reference once it is sent." : `Please pay, or give me your final answer in writing, by ${due}.`);
  return parts.join("\n\n");
}
