import { type Case, type Cond, daysBetween, factDef, type Lang, type ProofNode, type Text } from "@owed/core";
import { showValue } from "./letter";

const CAL: Record<string, Text> = {
  calendar: { en: "days", hi: "दिन" },
  "in-bank": { en: "bank working days", hi: "बैंक कार्य दिवस" },
  "us-business": { en: "business days", hi: "कार्य दिवस" },
  weekdays: { en: "working days", hi: "कार्य दिवस" },
};
const label = (key: Parameters<typeof factDef>[0], lang: Lang) => factDef(key).label[lang];
type Dated = Extract<Cond, { calendar: unknown }>;
const name = (to: Dated["to"], lang: Lang) =>
  to === "today" ? (lang === "hi" ? "आज" : "today") : label(typeof to === "string" ? to : to.on, lang).toLowerCase();

/** One condition in plain words: what the rule needs. */
export function describe(cond: Cond, lang: Lang): string {
  const hi = lang === "hi";
  switch (cond.op) {
    case "is": {
      const def = factDef(cond.key);
      const value =
        typeof cond.value === "boolean"
          ? showValue(cond.key, cond.value, lang)
          : def.kind === "choice"
            ? def.options[cond.value]?.[lang]
            : cond.value;
      return `${def.label[lang]}: ${value}`;
    }
    case "in": {
      const def = factDef(cond.key);
      return `${def.label[lang]}: ${cond.values.map((v) => (def.kind === "choice" ? def.options[v]?.[lang] : v)).join(hi ? " या " : " or ")}`;
    }
    case "atLeast":
      return hi
        ? `${label(cond.key, lang)}: कम से कम ${showValue(cond.key, cond.value, lang)}`
        : `${label(cond.key, lang)}: at least ${showValue(cond.key, cond.value, lang)}`;
    case "moreThan":
      return hi
        ? `${label(cond.key, lang)}: ${showValue(cond.key, cond.value, lang)} से अधिक`
        : `${label(cond.key, lang)}: more than ${showValue(cond.key, cond.value, lang)}`;
    case "lessThan":
      return hi
        ? `${label(cond.key, lang)}: ${showValue(cond.key, cond.value, lang)} से कम`
        : `${label(cond.key, lang)}: less than ${showValue(cond.key, cond.value, lang)}`;
    case "airportIn":
      return hi ? `${label(cond.key, lang)}: नियम के क्षेत्र में` : `${label(cond.key, lang)}: in ${cond.region}`;
    case "daysOver": {
      const unit = CAL[cond.calendar]![lang];
      if (cond.days === 0)
        return hi ? `${label(cond.from, lang)} बीत चुकी है` : `${label(cond.from, lang)}: that day has passed`;
      return hi
        ? `${label(cond.from, lang)} से ${name(cond.to, lang)} तक ${cond.days} ${unit} से अधिक`
        : `${label(cond.from, lang)} to ${name(cond.to, lang)}: more than ${cond.days} ${cond.days === 1 ? unit.replace(/s$/, "") : unit}`;
    }
    case "daysWithin":
      return hi
        ? `${label(cond.from, lang)} से ${name(cond.to, lang)} तक ${cond.days} ${CAL[cond.calendar]![lang]} के भीतर`
        : `${label(cond.from, lang)} to ${name(cond.to, lang)}: within ${cond.days} ${CAL[cond.calendar]![lang]}`;
    default:
      return "";
  }
}

export type Line = { id: string; text: string; result: ProofNode["result"]; measured?: string };
/** Flattens the proof tree into the checks a person would want to read. */
export function explain(node: ProofNode, lang: Lang, negated = false): Line[] {
  if (node.cond.op === "not") return node.children!.flatMap((c) => explain(c, lang, !negated));
  if (node.cond.op === "any" && node.children) {
    // For alternatives, show the one that decided it. Listing every failed route only confuses.
    const chosen = node.children.find((c) => c.result === node.result) ?? node.children[0];
    return chosen ? explain(chosen, lang, negated) : [];
  }
  if (node.children) return node.children.flatMap((c) => explain(c, lang, negated));
  const c = node.cond;
  const days = c.op === "daysOver" || c.op === "daysWithin";
  const result = negated && node.result !== "unknown" ? (node.result === "yes" ? "no" : "yes") : node.result;
  const text = negated ? `${lang === "hi" ? "नहीं" : "Not"}: ${describe(c, lang)}` : describe(c, lang);
  const said =
    result === "no" && "key" in c && node.actual !== undefined && node.measured === undefined
      ? showValue(c.key, node.actual, lang)
      : null;
  return [
    {
      id: JSON.stringify(c),
      text,
      result,
      ...(said ? { measured: `${lang === "hi" ? "आपका" : "yours"}: ${said}` } : {}),
      ...(node.measured !== undefined && !(days && c.days === 0)
        ? {
            measured: days
              ? `${node.measured} ${node.measured === 1 && lang === "en" ? "day" : CAL[c.calendar]![lang]}`
              : "key" in c
                ? showValue(c.key, node.measured, lang)
                : "",
          }
        : {}),
    },
  ];
}
export const ageInDays = (c: Case, today: string) => daysBetween(c.createdOn, today);
