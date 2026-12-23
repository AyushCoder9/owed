/** Whole minor units only (paise, cents). Never floating point. */
export type Money = { minor: number; currency: string };

/** Minor-unit digits for currencies that do not use two. */
const DIGITS: Record<string, number> = {
  JPY: 0,
  KRW: 0,
  VND: 0,
  CLP: 0,
  ISK: 0,
  KWD: 3,
  BHD: 3,
  OMR: 3,
  JOD: 3,
  TND: 3,
};
export const digitsOf = (currency: string) => DIGITS[currency] ?? 2;

export function money(minor: number, currency: string): Money {
  if (!Number.isSafeInteger(minor)) throw new RangeError(`Not a whole minor amount: ${minor}`);
  return { minor, currency };
}

/** Whole major units, for example inr(100) is one hundred rupees. */
const major = (currency: string) => (amount: number) => money(amount * 10 ** digitsOf(currency), currency);
export const inr = major("INR");
export const eur = major("EUR");

export function add(a: Money, b: Money): Money {
  if (a.currency !== b.currency) throw new TypeError(`Cannot add ${a.currency} to ${b.currency}`);
  return money(a.minor + b.minor, a.currency);
}
export const times = (a: Money, whole: number) => money(a.minor * whole, a.currency);
export const minOf = (a: Money, b: Money) => (add(a, b) && a.minor <= b.minor ? a : b);

/** Totals are kept per currency. We never convert, because a converted total is a guess. */
export function totals(items: Money[]): Money[] {
  const sums = new Map<string, number>();
  for (const m of items) sums.set(m.currency, (sums.get(m.currency) ?? 0) + m.minor);
  return [...sums].map(([currency, minor]) => ({ currency, minor }));
}

export function formatMoney(m: Money, locale = "en"): string {
  const digits = digitsOf(m.currency);
  const whole = m.minor % 10 ** digits === 0;
  return new Intl.NumberFormat(m.currency === "INR" && locale === "en" ? "en-IN" : locale, {
    style: "currency",
    currency: m.currency,
    minimumFractionDigits: whole ? 0 : digits,
    maximumFractionDigits: digits,
  }).format(m.minor / 10 ** digits);
}

const SYMBOLS: [RegExp, string][] = [
  [/₹|\bRs\.?|\bINR\b/i, "INR"],
  [/€|\bEUR\b/i, "EUR"],
  [/£|\bGBP\b/i, "GBP"],
  [/\$|\bUSD\b/i, "USD"],
];

/** Reads "₹1,24,500.00", "Rs 500", "1.234,56 €" and "USD 40". Returns null when unsure. */
export function parseMoney(text: string, fallback?: string): Money | null {
  const currency = SYMBOLS.find(([re]) => re.test(text))?.[1] ?? fallback;
  const number = text.match(/\d[\d.,]*/)?.[0].replace(/[.,]$/, "");
  if (!currency || !number) return null;
  // The last separator is decimal only when one or two digits follow it.
  const decimal = number.match(/[.,](\d{1,2})$/);
  const whole = (decimal ? number.slice(0, decimal.index) : number).replace(/[.,]/g, "");
  const digits = digitsOf(currency);
  const fraction = (decimal?.[1] ?? "").padEnd(digits, "0").slice(0, digits);
  const minor = Number(whole + fraction);
  return Number.isSafeInteger(minor) ? money(minor, currency) : null;
}
