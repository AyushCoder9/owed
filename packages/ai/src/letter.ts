import {
  type Block,
  type Case,
  decidingFacts,
  dueDay,
  type FactKey,
  factDef,
  formatDay,
  formatMoney,
  type Lang,
  type Letter,
  type Money,
  provenRules,
  type Rule,
  type Value,
} from "@owed/core";

export function showValue(key: FactKey, v: Value | null, lang: Lang = "en"): string {
  const def = factDef(key);
  const locale = lang === "hi" ? "hi-IN" : "en-GB";
  if (v === null) return lang === "hi" ? "पता नहीं" : "Not known";
  if (typeof v === "boolean") return v ? (lang === "hi" ? "हाँ" : "Yes") : lang === "hi" ? "नहीं" : "No";
  if (typeof v === "object") return "minor" in v ? formatMoney(v) : `${v.city} (${v.code})`;
  if (def.kind === "day") return formatDay(v as string, locale);
  if (def.kind === "minutes") {
    const h = Math.floor((v as number) / 60),
      m = (v as number) % 60;
    return lang === "hi"
      ? `${h} घंटे ${m} मिनट`
      : [h && `${h} ${h === 1 ? "hour" : "hours"}`, (m || !h) && `${m} ${m === 1 ? "minute" : "minutes"}`]
          .filter(Boolean)
          .join(" ");
  }
  if (def.kind === "choice") return def.options[v as string]?.[lang] ?? String(v);
  return String(v);
}

const list = (m: Money[]) => m.map((x) => formatMoney(x)).join(" + ");
/** The words a rule rests on: the official text, or the promise the user showed us. */
export const quoteFor = (rule: Rule, c: Case) => rule.source.quote || String(c.facts["promise.quote"]?.value ?? "");

/** Facts worth stating in a letter. Negative and internal answers read badly and add nothing. */
const SKIP = new Set<FactKey>([
  "place",
  "flight.extraordinary",
  "flight.euCarrier",
  "charge.shared",
  "charge.reported",
  "promise.exists",
  "promise.quote",
  "company",
  "shop.online",
  "product.misused",
  "invoice.business",
]);

export function buildLetter(
  c: Case,
  rules: readonly Rule[],
  opts: { lang: Lang; today: string; name?: string },
): Letter {
  const { lang, today } = opts;
  const hi = lang === "hi";
  const proven = provenRules(c, rules);
  const lead = proven[0];
  if (!lead || !c.decision) throw new Error("A letter needs a proven rule");
  const total = list(c.decision.total);
  const company = String(c.facts.company?.value ?? (hi ? "महोदय/महोदया" : "Customer Relations"));
  const due = formatDay(dueDay(today, lead.payWithin.days, lead.payWithin.calendar), hi ? "hi-IN" : "en-GB");
  const facts = decidingFacts(c).filter(
    (k) => !SKIP.has(k) && c.facts[k]?.value !== null && c.facts[k]?.value !== false,
  );
  const extras = (["flight.number", "payment.reference", "payment.amount", "order.items"] as const).filter(
    (k) => c.facts[k]?.value,
  );
  const lines = [...new Set<FactKey>([...extras, ...facts])].map((k) => {
    const label = factDef(k).label[lang],
      value = c.facts[k]?.value ?? null;
    if (value === true) return label;
    return k.endsWith(".problem") ? showValue(k, value, lang) : `${label}: ${showValue(k, value, lang)}`;
  });

  let n = 0;
  const text = (t: string): Block => ({ id: `b${n++}`, kind: "text", text: t });
  const blocks: Block[] = [
    text(hi ? `${company},` : `Dear ${company},`),
    text(
      total
        ? hi
          ? `मैं ${total} के भुगतान का अनुरोध कर रहा/रही हूँ।`
          : `I am writing to ask you to pay ${total}.`
        : hi
          ? `${lead.remedy.hi}`
          : `I am writing to ask you to put this right. ${lead.remedy.en}`,
    ),
    text(`${hi ? "क्या हुआ" : "What happened"}:\n${lines.map((l) => `- ${l}`).join("\n")}`),
  ];
  for (const rule of proven) {
    const quote = quoteFor(rule, c);
    const mine = !rule.source.quote;
    if (quote) {
      blocks.push(
        text(
          mine
            ? hi
              ? "आपने लिखा था:"
              : "You wrote:"
            : hi
              ? `${rule.source.publisher} का नियम (${rule.source.reference}) कहता है:`
              : `The rule that applies is ${rule.source.reference}, from the ${rule.source.publisher}. It says:`,
        ),
      );
      blocks.push({ id: `b${n++}`, kind: "quote", text: quote, ruleId: rule.id });
    }
    const amount = c.decision.results.find((r) => r.ruleId === rule.id)?.amount;
    if (amount)
      blocks.push(
        text(
          `${hi ? "राशि कैसे बनी" : "How the amount is worked out"}:\n${amount.steps.map((s) => `- ${s.text[lang]}${s.amount ? `: ${formatMoney(s.amount)}` : ""}`).join("\n")}`,
        ),
      );
  }
  blocks.push(
    text(
      hi
        ? `कृपया ${due} तक भुगतान करें या लिखित में कारण बताएँ, और वह नियम भी जिस पर आप निर्भर हैं।`
        : `Please pay by ${due}, or tell me in writing why not and which rule you rely on.`,
    ),
    text(
      hi ? "मेरे पास प्रमाण हैं और मैं उन्हें भेज सकता/सकती हूँ।" : "I have kept the documents that show this and can send copies.",
    ),
    text(hi ? `धन्यवाद,\n${opts.name || "[आपका नाम]"}` : `Yours faithfully,\n${opts.name || "[Your name]"}`),
  );
  const ref = c.facts["flight.number"]?.value ?? c.facts["payment.reference"]?.value ?? "";
  return {
    lang,
    editedAt: today,
    blocks,
    subject: `${lead.title[lang]}${ref ? `, ${ref}` : ""}${total ? `: ${total}` : ""}`,
  };
}

export const letterText = (l: Letter) =>
  l.blocks.map((b) => (b.kind === "quote" ? `“${b.text}”` : b.text)).join("\n\n");

export type LetterProblem = {
  blockId: string;
  kind: "changed-quote" | "unknown-quote" | "wrong-amount" | "threat";
  detail: string;
};
const flat = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/** The last gate before sending. It applies equally to our words, a model's words and the user's edits. */
export function checkLetter(letter: Letter, c: Case, rules: readonly Rule[]): LetterProblem[] {
  const problems: LetterProblem[] = [];
  const sources = [
    ...provenRules(c, rules).map((r) => quoteFor(r, c)),
    ...c.docs.map((d) => d.text),
    ...c.messages.map((m) => m.text),
  ].map(flat);
  const known = new Set<string>();
  const note = (m: Money | undefined) => m && known.add(`${m.currency}${Math.abs(m.minor)}`);
  for (const f of Object.values(c.facts))
    if (f?.value && typeof f.value === "object" && "minor" in f.value) note(f.value);
  for (const r of c.decision?.results ?? []) {
    note(r.amount?.sure);
    note(r.amount?.upTo);
    for (const s of r.amount?.steps ?? []) {
      note(s.amount);
      for (const x of amountsIn(s.text.en)) known.add(x);
    }
  }
  for (const m of [...(c.decision?.total ?? []), ...(c.decision?.upTo ?? [])]) note(m);

  for (const b of letter.blocks) {
    if (b.kind === "quote") {
      const rule = rules.find((r) => r.id === b.ruleId);
      if (!rule || flat(quoteFor(rule, c)) !== flat(b.text))
        problems.push({ blockId: b.id, kind: "changed-quote", detail: b.text });
      continue;
    }
    for (const m of b.text.matchAll(/[“"]([^”"]{8,})[”"]/g)) {
      if (!sources.some((s) => s.includes(flat(m[1]!))))
        problems.push({ blockId: b.id, kind: "unknown-quote", detail: m[1]! });
    }
    for (const a of amountsIn(b.text))
      if (!known.has(a)) problems.push({ blockId: b.id, kind: "wrong-amount", detail: a });
    const threat = b.text.match(/\b(police|arrest|jail|criminal charges|ruin you|expose you)\b/i);
    if (threat) problems.push({ blockId: b.id, kind: "threat", detail: threat[0] });
  }
  return problems;
}

function amountsIn(text: string): string[] {
  const codes: Record<string, string> = { "₹": "INR", "€": "EUR", $: "USD", "£": "GBP" };
  return [...text.matchAll(/([₹€$£])\s?(\d[\d,]*(?:\.\d{1,2})?)/g)].map(
    (m) => `${codes[m[1]!]}${Math.round(Number(m[2]!.replace(/,/g, "")) * 100)}`,
  );
}

/** A mail link carries the whole letter, so the user's own mail app does the sending. */
export const mailLink = (l: Letter, to = "") =>
  `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(l.subject)}&body=${encodeURIComponent(letterText(l))}`;

export function callScript(c: Case, rules: readonly Rule[], lang: Lang = "en"): string[] {
  const lead = provenRules(c, rules)[0];
  const total = list(c.decision?.total ?? []);
  if (!lead) return [];
  return lang === "hi"
    ? [
        "नाम, तारीख़ और शिकायत संख्या पूछकर लिख लें।",
        `कहें: “मुझे ${total || "समाधान"} चाहिए। नियम ${lead.source.reference} है।”`,
        "मना करें तो पूछें कि किस लिखित नियम के आधार पर।",
        "कॉल पर वाउचर स्वीकार न करें। लिखित में माँगें।",
        "अंत में दोहराएँ कि किस तारीख़ तक जवाब मिलेगा।",
      ]
    : [
        "Ask for the agent's name and a complaint number. Write both down.",
        `Say: “I am asking for ${total || "this to be put right"}. The rule is ${lead.source.reference}.”`,
        "If they refuse, ask which written rule they are relying on.",
        "Do not accept a voucher on the call. Ask for the offer in writing.",
        "Before you hang up, repeat the date they will answer by.",
      ];
}
