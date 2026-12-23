import { type Calendar, countDays, type Day, dueDay } from "./dates";
import { type Airport, type CaseType, distanceKm, type FactKey, type FactMap, type Text, type Value } from "./facts";
import { type Money, totals } from "./money";

/** Three answers, not two. "unknown" becomes a question, never a guess. */
export type Tri = "yes" | "no" | "unknown";

/** The end of a waiting period: the date it finished, or today while it is still running. */
export type Until = { when: FactKey; on: FactKey };

export type Cond =
  | { op: "all" | "any"; of: Cond[] }
  | { op: "not"; of: Cond }
  | { op: "is"; key: FactKey; value: string | boolean }
  | { op: "in"; key: FactKey; values: string[] }
  | { op: "atLeast" | "moreThan" | "lessThan"; key: FactKey; value: number }
  | { op: "airportIn"; key: FactKey; region: string; countries: readonly string[] }
  | { op: "daysOver" | "daysWithin"; from: FactKey; to: FactKey | "today" | Until; days: number; calendar: Calendar };

export type ProofNode = {
  cond: Cond;
  result: Tri;
  /** Facts still needed before this node can be decided, in the order to ask. */
  missing: FactKey[];
  /** What we measured, such as the number of days, when there is a number. */
  measured?: number;
  /** What the case says, so a failed check can show the difference. */
  actual?: Value;
  children?: ProofNode[];
};

export const all = (...of: Cond[]): Cond => ({ op: "all", of });
export const any = (...of: Cond[]): Cond => ({ op: "any", of });
export const not = (of: Cond): Cond => ({ op: "not", of });
export const is = (key: FactKey, value: string | boolean): Cond => ({ op: "is", key, value });
export const oneOf = (key: FactKey, ...values: string[]): Cond => ({ op: "in", key, values });
export const atLeast = (key: FactKey, value: number): Cond => ({ op: "atLeast", key, value });
export const moreThan = (key: FactKey, value: number): Cond => ({ op: "moreThan", key, value });
export const lessThan = (key: FactKey, value: number): Cond => ({ op: "lessThan", key, value });
export const airportIn = (key: FactKey, region: string, countries: readonly string[]): Cond => ({
  op: "airportIn",
  key,
  region,
  countries,
});
export const daysOver = (
  from: FactKey,
  to: FactKey | "today" | Until,
  days: number,
  calendar: Calendar = "calendar",
): Cond => ({ op: "daysOver", from, to, days, calendar });
export const daysWithin = (
  from: FactKey,
  to: FactKey | "today" | Until,
  days: number,
  calendar: Calendar = "calendar",
): Cond => ({ op: "daysWithin", from, to, days, calendar });

export type Step = { text: Text; amount?: Money };
export type Amount = {
  /** What the rule gives without argument. Totals use this figure. */
  sure: Money;
  /** The most the rule allows, when the company may lawfully reduce it. */
  upTo?: Money;
  steps: Step[];
};

export type Source = {
  publisher: string;
  reference: string;
  url: string;
  /** Exact words from the source. The rules package tests them against a stored copy. */
  quote: string;
  /** File name of the stored copy. Absent when the source is the user's own document. */
  copy?: string;
  checkedOn: Day;
};

export type Rule = {
  id: string;
  /** Versions of the same right share a family. The one in force on the day of the event applies. */
  family: string;
  types: CaseType[];
  title: Text;
  inForce: { from: Day; to: Day | null };
  /** The fact that fixes which version applies. */
  datedBy: FactKey;
  source: Source;
  /** Whether this rule governs the event at all. A "no" here means "not our law", not "nothing owed". */
  scope: Cond;
  /** Considered only once this fact is true, so it never adds questions of its own. */
  optIn?: FactKey;
  when: Cond;
  amount?: (f: Facts) => Amount;
  /** Said plainly when there is no sum to claim, for example a repair. */
  remedy: Text;
  /** How long the organisation has to pay once asked. */
  payWithin: { days: number; calendar: Calendar };
  /** Rules sharing a slot pay for the same loss, so only the largest is counted. */
  slot: string;
  notes?: Text[];
};

class Missing extends Error {
  constructor(readonly key: FactKey) {
    super(key);
  }
}

/** Typed access to facts. Asking for one we do not have stops the sum and reports which. */
export class Facts {
  constructor(
    private readonly map: FactMap,
    readonly today: Day,
  ) {}
  get(key: FactKey): Value | undefined {
    return this.map[key]?.value ?? undefined;
  }
  private need<T extends Value>(key: FactKey): T {
    const v = this.get(key);
    if (v === undefined) throw new Missing(key);
    return v as T;
  }
  money = (key: FactKey) => this.need<Money>(key);
  text = (key: FactKey) => this.need<string>(key);
  number = (key: FactKey) => this.need<number>(key);
  day = (key: FactKey) => this.need<Day>(key);
  km = () => distanceKm(this.need<Airport>("flight.from"), this.need<Airport>("flight.to"));
  /** Resolves the end of a period, or names the fact that would settle it. */
  end(to: FactKey | "today" | Until): Day | { missing: FactKey } {
    if (to === "today") return this.today;
    if (typeof to === "string") return (this.get(to) as Day | undefined) ?? { missing: to };
    const done = this.get(to.when);
    if (done === undefined) return { missing: to.when };
    return done ? ((this.get(to.on) as Day | undefined) ?? { missing: to.on }) : this.today;
  }
  days(from: FactKey, to: FactKey | "today" | Until, calendar: Calendar = "calendar"): number {
    const end = this.end(to);
    if (typeof end !== "string") throw new Missing(end.missing);
    return countDays(this.day(from), end, calendar);
  }
}

const tri = (b: boolean): Tri => (b ? "yes" : "no");

export function prove(cond: Cond, f: Facts): ProofNode {
  const leaf = (key: FactKey, test: (v: Value) => boolean): ProofNode => {
    const v = f.get(key);
    return v === undefined
      ? { cond, result: "unknown", missing: [key] }
      : { cond, result: tri(test(v)), missing: [], actual: v, measured: typeof v === "number" ? v : undefined };
  };
  switch (cond.op) {
    case "all":
    case "any": {
      const children = cond.of.map((c) => prove(c, f));
      const decisive: Tri = cond.op === "all" ? "no" : "yes";
      const result: Tri = children.some((c) => c.result === decisive)
        ? decisive
        : children.some((c) => c.result === "unknown")
          ? "unknown"
          : decisive === "no"
            ? "yes"
            : "no";
      // Once the answer is settled, the remaining facts no longer matter, so we do not ask for them.
      const missing = result === "unknown" ? [...new Set(children.flatMap((c) => c.missing))] : [];
      return { cond, result, missing, children };
    }
    case "not": {
      const child = prove(cond.of, f);
      const result: Tri = child.result === "unknown" ? "unknown" : tri(child.result === "no");
      return { cond, result, missing: child.missing, children: [child] };
    }
    case "is":
      return leaf(cond.key, (v) => v === cond.value);
    case "in":
      return leaf(cond.key, (v) => cond.values.includes(v as string));
    case "atLeast":
      return leaf(cond.key, (v) => (v as number) >= cond.value);
    case "moreThan":
      return leaf(cond.key, (v) => (v as number) > cond.value);
    case "lessThan":
      return leaf(cond.key, (v) => (v as number) < cond.value);
    case "airportIn":
      return leaf(cond.key, (v) => cond.countries.includes((v as Airport).country));
    case "daysOver":
    case "daysWithin": {
      const from = f.get(cond.from) as Day | undefined;
      const end = f.end(cond.to);
      const missing = [...(from ? [] : [cond.from]), ...(typeof end === "string" ? [] : [end.missing])];
      if (!from || typeof end !== "string") return { cond, result: "unknown", missing };
      const measured = countDays(from, end, cond.calendar);
      const pass = cond.op === "daysOver" ? measured > cond.days : measured >= 0 && measured <= cond.days;
      return { cond, result: tri(pass), missing: [], measured };
    }
  }
}

export type RuleResult = {
  ruleId: string;
  result: Tri;
  proof: ProofNode;
  amount?: Amount;
  /** Set when the right is proven but the sum needs one more fact. */
  amountNeeds?: FactKey;
  /** Another rule already pays for the same loss. */
  coveredBy?: string;
};

export type Decision = {
  verdict: "owed" | "not-owed" | "need-info" | "no-rule";
  results: RuleResult[];
  total: Money[];
  upTo: Money[];
  /** The single most useful thing to ask next. */
  ask: FactKey | null;
  /** Facts the user said they do not know, which still block an answer. */
  stuckOn: FactKey[];
  decidedOn: Day;
};

/** Returns the version in force, or every version while the date is unknown and they might differ. */
export function applicable(rules: readonly Rule[], type: CaseType, f: Facts): Rule[] {
  const seen = new Set<string>();
  const out: Rule[] = [];
  for (const rule of rules) {
    if (!rule.types.includes(type)) continue;
    if (rule.optIn && f.get(rule.optIn) !== true) continue;
    if (prove(rule.scope, f).result === "no") continue;
    const day = f.get(rule.datedBy) as Day | undefined;
    if (day) {
      if (day >= rule.inForce.from && (!rule.inForce.to || day < rule.inForce.to)) out.push(rule);
    } else if (!seen.has(rule.family)) {
      // Date not known yet: use one version to drive the questions. Its date is asked for below.
      seen.add(rule.family);
      out.push(rule);
    }
  }
  return out;
}

export function decide(rules: readonly Rule[], type: CaseType, map: FactMap, today: Day): Decision {
  const f = new Facts(map, today);
  const considered = applicable(rules, type, f);
  const results = considered.map((rule): RuleResult => {
    const proof = prove(all(rule.scope, rule.when), f);
    const dated = f.get(rule.datedBy) !== undefined;
    // Without the date we cannot know which law applied, so a "yes" is not yet safe.
    if (!dated && proof.result !== "no") {
      const missing = [...new Set([...proof.missing, rule.datedBy])];
      return { ruleId: rule.id, result: "unknown", proof: { ...proof, result: "unknown", missing } };
    }
    if (proof.result !== "yes" || !rule.amount) return { ruleId: rule.id, result: proof.result, proof };
    try {
      return { ruleId: rule.id, result: "yes", proof, amount: rule.amount(f) };
    } catch (e) {
      if (e instanceof Missing) return { ruleId: rule.id, result: "yes", proof, amountNeeds: e.key };
      throw e;
    }
  });

  const slotOf = (r: RuleResult) => considered.find((x) => x.id === r.ruleId)!.slot;
  const best = new Map<string, RuleResult>();
  for (const r of results) {
    if (r.result !== "yes") continue;
    const slot = slotOf(r);
    const current = best.get(slot);
    const size = (x: RuleResult) => x.amount?.sure.minor ?? -1;
    if (!current || size(r) > size(current)) best.set(slot, r);
  }
  for (const r of results) {
    const winner = r.result === "yes" ? best.get(slotOf(r)) : undefined;
    if (winner && winner !== r) r.coveredBy = winner.ruleId;
  }

  const counted = results.filter((r) => r.result === "yes" && !r.coveredBy);
  const wanted = [
    ...results
      .filter((r) => r.result === "unknown")
      .sort((a, b) => a.proof.missing.length - b.proof.missing.length)
      .flatMap((r) => r.proof.missing),
    ...counted.flatMap((r) => (r.amountNeeds ? [r.amountNeeds] : [])),
  ];
  const saidUnknown = (k: FactKey) => map[k] !== undefined && map[k]?.value === null;
  const verdict: Decision["verdict"] = counted.length
    ? "owed"
    : results.some((r) => r.result === "unknown")
      ? "need-info"
      : considered.length
        ? "not-owed"
        : "no-rule";

  return {
    verdict,
    results,
    total: totals(counted.flatMap((r) => (r.amount ? [r.amount.sure] : []))),
    upTo: totals(counted.flatMap((r) => (r.amount ? [r.amount.upTo ?? r.amount.sure] : []))),
    ask: wanted.find((k) => !saidUnknown(k)) ?? null,
    stuckOn: [...new Set(wanted.filter(saidUnknown))],
    decidedOn: today,
  };
}

/** The day an organisation should have paid, counted from the day it was asked. */
export const payBy = (rule: Rule, askedOn: Day) => dueDay(askedOn, rule.payWithin.days, rule.payWithin.calendar);
