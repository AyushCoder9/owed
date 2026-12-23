import { addDays, type Day, daysBetween, parseDay } from "./dates";
import { type Money, parseMoney } from "./money";

export type Payment = { on: Day; name: string; amount: Money; start: number; end: number };
export type Subscription = {
  name: string;
  amount: Money;
  every: "week" | "month" | "quarter" | "year";
  last: Day;
  next: Day;
  /** Set when the latest charge is higher than the one before. */
  roseFrom?: Money;
  payments: Payment[];
};

/** Reads one payment per line: a date, a name and an amount, in any order a bank might print them. */
export function readStatement(text: string, currency?: string): Payment[] {
  const out: Payment[] = [];
  let at = 0;
  for (const line of text.split("\n")) {
    const start = at;
    at += line.length + 1;
    const on = parseDay(line);
    if (!on || /\b(CR|credit(ed)?|salary|refund)\b/i.test(line)) continue;
    const rest = line.replace(/\d{4}-\d{2}-\d{2}|\d{1,2}[\s\-/.]+(?:[A-Za-z]{3,9}|\d{1,2})[\s,\-/.]+\d{2,4}/, " ");
    const figures = rest.match(/(?:₹|Rs\.?|INR|€|\$|£)?\s?\d[\d,]*\.\d{2}\b|(?:₹|Rs\.?|€|\$|£)\s?\d[\d,]*/g);
    const amount = figures?.[0] && parseMoney(figures[0], currency);
    // The first figure is the payment. A second one is usually the running balance.
    const name = rest
      .split(figures?.[0] ?? "\n")[0]!
      .replace(/\b(UPI|POS|ECOM|AUTOPAY|SI|ACH|DEBIT|CARD|DR|NACH)\b|[|/*_-]+|\b\d{4,}\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (amount && name.length > 1) out.push({ on, name, amount, start, end: start + line.length });
  }
  return out;
}

const PERIODS = [
  ["week", 7, 1],
  ["month", 30.4, 4],
  ["quarter", 91.3, 7],
  ["year", 365.25, 12],
] as const;
const same = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z]/g, "")
    .slice(0, 12);

/** Two payments to one name, a steady gap apart and within 40% of each other, look like a renewal. */
export function findSubscriptions(payments: Payment[]): Subscription[] {
  const groups = Map.groupBy(payments, (p) => same(p.name));
  const out: Subscription[] = [];
  for (const group of groups.values()) {
    const list = [...group].sort((a, b) => a.on.localeCompare(b.on));
    if (list.length < 2) continue;
    const gaps = list.slice(1).map((p, i) => daysBetween(list[i]!.on, p.on));
    const period = PERIODS.find(([, days, slack]) => gaps.every((g) => Math.abs(g - days) <= slack));
    const sizes = list.map((p) => p.amount.minor);
    if (!period || Math.max(...sizes) > Math.min(...sizes) * 1.4) continue;
    const last = list.at(-1)!,
      before = list.at(-2)!;
    out.push({
      name: last.name,
      amount: last.amount,
      every: period[0],
      last: last.on,
      next: addDays(last.on, Math.round(period[1])),
      payments: list,
      ...(last.amount.minor > before.amount.minor ? { roseFrom: before.amount } : {}),
    });
  }
  return out.sort((a, b) => a.next.localeCompare(b.next));
}
export const perYear = (s: Subscription): Money => ({
  ...s.amount,
  minor: s.amount.minor * { week: 52, month: 12, quarter: 4, year: 1 }[s.every],
});
