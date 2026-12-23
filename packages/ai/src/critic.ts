import {
  type Case,
  type Cond,
  evidence,
  type FactKey,
  factDef,
  formatMoney,
  type ProofNode,
  provenRules,
  type Rule,
  type Text,
} from "@owed/core";

export type Weakness = {
  id: string;
  severity: "high" | "medium" | "low";
  text: Text;
  fix: Text;
  fact?: FactKey;
  ruleId?: string;
};

/** Where to find proof for a fact that so far rests on the user's word alone. */
const PROOF: Partial<Record<FactKey, Text>> = {
  "flight.delay": {
    en: "Ask the airline for a delay certificate, or save a flight tracking page for that day.",
    hi: "एयरलाइन से देरी प्रमाणपत्र माँगें, या उस दिन का उड़ान ट्रैकिंग पेज सहेजें।",
  },
  "flight.toldOn": { en: "Find the email or text that told you.", hi: "वह ईमेल या संदेश ढूँढें जिसमें बताया गया।" },
  "payment.debitedOn": { en: "Add the bank message or statement line.", hi: "बैंक संदेश या स्टेटमेंट की पंक्ति जोड़ें।" },
  "payment.returnedOn": { en: "Add the statement line that shows it coming back.", hi: "वापसी वाली स्टेटमेंट पंक्ति जोड़ें।" },
  "payment.arrived": {
    en: "Ask the other person for a screenshot of their statement for that day.",
    hi: "सामने वाले से उस दिन के स्टेटमेंट का स्क्रीनशॉट माँगें।",
  },
  "charge.reportedOn": { en: "Add the complaint number or the bank's reply.", hi: "शिकायत संख्या या बैंक का जवाब जोड़ें।" },
  "order.problem": {
    en: "Add a photo of what arrived, or the chat where you reported it.",
    hi: "जो आया उसकी फ़ोटो, या शिकायत वाली चैट जोड़ें।",
  },
  "shop.cancelledOn": { en: "Add the return request or cancellation email.", hi: "वापसी अनुरोध या रद्द करने का ईमेल जोड़ें।" },
  "shop.sentBack": { en: "Add the courier receipt.", hi: "कूरियर रसीद जोड़ें।" },
  "product.faultOn": { en: "Take a dated photo or video of the fault.", hi: "ख़राबी की तारीख़ वाली फ़ोटो या वीडियो लें।" },
  "promise.quote": { en: "Add the page or message with their words.", hi: "उनके शब्दों वाला पन्ना या संदेश जोड़ें।" },
  "invoice.workDone": { en: "Add the message where they accepted the work.", hi: "वह संदेश जोड़ें जिसमें उन्होंने काम स्वीकारा।" },
};
const ANY: Text = {
  en: "Add a document, photo or message that shows it.",
  hi: "इसे दिखाने वाला दस्तावेज़, फ़ोटो या संदेश जोड़ें।",
};
/** Things nobody can prove from their side, so asking for proof would only discourage people. */
const NO_PROOF = new Set<FactKey>([
  "place",
  "shop.problem",
  "flight.problem",
  "charge.kind",
  "flight.extraordinary",
  "flight.euCarrier",
  "charge.shared",
  "product.misused",
  "shop.agreedToWait",
  "flight.refunded",
  "order.refunded",
  "shop.refunded",
  "promise.paid",
  "payment.returned",
  "promise.exists",
  "charge.reported",
  "product.fixed",
  "flight.travelled",
]);
export const proofFor = (key: FactKey): Text => PROOF[key] ?? ANY;
export const canBeProved = (key: FactKey) => !NO_PROOF.has(key);

function* leaves(n: ProofNode): Generator<ProofNode> {
  if (n.children) for (const c of n.children) yield* leaves(c);
  else yield n;
}
const limit = (c: Cond) =>
  c.op === "atLeast" || c.op === "moreThan" ? c.value : c.op === "daysOver" || c.op === "daysWithin" ? c.days : null;

/** Attacks our own claim before the company can. Every point names the fact or rule it is about. */
export function findWeaknesses(c: Case, rules: readonly Rule[]): Weakness[] {
  const out: Weakness[] = [];
  const proven = provenRules(c, rules);
  for (const e of evidence(c)) {
    if (e.status === "told" && canBeProved(e.key)) {
      const label = factDef(e.key).label;
      out.push({
        id: `told:${e.key}`,
        fact: e.key,
        severity: PROOF[e.key] ? "high" : "medium",
        fix: proofFor(e.key),
        text: { en: `“${label.en}” rests only on your word.`, hi: `“${label.hi}” केवल आपके कहने पर टिका है।` },
      });
    }
    if (e.status === "proved" && !e.fact.confirmed) {
      const label = factDef(e.key).label;
      out.push({
        id: `check:${e.key}`,
        fact: e.key,
        severity: "low",
        text: { en: `You have not checked “${label.en}” yet.`, hi: `आपने “${label.hi}” अभी नहीं जाँचा।` },
        fix: { en: "Open it beside the document and confirm it.", hi: "दस्तावेज़ के साथ मिलाकर पुष्टि करें।" },
      });
    }
  }
  for (const rule of proven) {
    const result = c.decision?.results.find((r) => r.ruleId === rule.id);
    for (const n of result ? leaves(result.proof) : []) {
      const at = limit(n.cond);
      if (n.measured === undefined || at === null || n.result !== "yes") continue;
      const near = n.cond.op.startsWith("days") ? 1 : 15;
      if (Math.abs(n.measured - at) <= near) {
        out.push({
          id: `close:${rule.id}`,
          ruleId: rule.id,
          severity: "medium",
          text: {
            en: `This is close to the limit: ${n.measured} against ${at}. They may argue the exact figure.`,
            hi: `यह सीमा के बहुत पास है: ${n.measured}, सीमा ${at}। वे सटीक आँकड़े पर बहस कर सकते हैं।`,
          },
          fix: { en: "Get a record that shows the exact time or date.", hi: "सटीक समय या तारीख़ दिखाने वाला रिकॉर्ड लें।" },
        });
      }
    }
    if (result?.amount?.upTo) {
      out.push({
        id: `half:${rule.id}`,
        ruleId: rule.id,
        severity: "low",
        text: {
          en: `The company may lawfully pay ${formatMoney(result.amount.sure)} instead of ${formatMoney(result.amount.upTo)}.`,
          hi: `कंपनी क़ानूनन ${formatMoney(result.amount.upTo)} की जगह ${formatMoney(result.amount.sure)} दे सकती है।`,
        },
        fix: { en: "Ask for the lower sum as the minimum you will accept.", hi: "कम राशि को न्यूनतम मानकर माँगें।" },
      });
    }
  }
  if (c.facts["flight.extraordinary"]?.value === false && c.type === "flight") {
    out.push({
      id: "reason",
      fact: "flight.extraordinary",
      severity: "medium",
      text: { en: "They may blame weather or air traffic control.", hi: "वे मौसम या एयर ट्रैफ़िक को दोष दे सकते हैं।" },
      fix: {
        en: "Ask for the reason in writing. The airline has to prove it, not you.",
        hi: "कारण लिखित में माँगें। साबित एयरलाइन को करना है, आपको नहीं।",
      },
    });
  }
  const order = { high: 0, medium: 1, low: 2 };
  return out.sort((a, b) => order[a.severity] - order[b.severity]);
}
