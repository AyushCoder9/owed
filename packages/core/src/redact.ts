export type Redaction = { kind: "card" | "account" | "id" | "phone" | "email" | "upi"; start: number; end: number };

function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
}

const PATTERNS: [Redaction["kind"], RegExp, ((m: string) => boolean)?][] = [
  ["email", /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
  ["upi", /\b[\w.-]{2,}@[a-z]{2,}\b/gi],
  ["card", /\b(?:\d[ -]?){12,18}\d\b/g, (m) => luhn(m.replace(/\D/g, ""))],
  ["account", /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g],
  ["id", /(?<!\d\s?)\b\d{4}\s\d{4}\s\d{4}\b(?!\s?\d)/g],
  ["id", /\b[A-Z]{5}\d{4}[A-Z]\b/g],
  ["id", /\b(?:passport|aadhaar|ssn)\W{0,4}(?:no\.?|number)?\W{0,3}[A-Z0-9-]{6,14}\b/gi],
  ["account", /(?<=\b(?:a\/c|account|acct)\W{0,3}(?:no\.?|number|ending)?\W{0,4})[X*x\d]{6,18}\b/gi],
  ["phone", /(?<![\d.,₹$€£])(?:\+\d{1,3}[ -]?)?(?:\(\d{2,4}\)[ -]?)?\d{5}[ -]?\d{5}(?!\d)/g],
  ["phone", /\+\d{1,3}(?:[ -]?\d{2,5}){2,4}\b/g],
];

/**
 * Masks personal details before any text leaves the device. The mask has the same length as the
 * original, so every position we already recorded still points at the right word.
 */
export function redact(
  text: string,
  keep: { start: number; end: number }[] = [],
): { text: string; found: Redaction[] } {
  const found: Redaction[] = [];
  let out = text;
  for (const [kind, re, valid] of PATTERNS) {
    for (const m of out.matchAll(re)) {
      const start = m.index,
        end = start + m[0].length;
      if ((valid && !valid(m[0])) || keep.some((k) => start < k.end && end > k.start)) continue;
      found.push({ kind, start, end });
      out = out.slice(0, start) + m[0].replace(/[^\s]/g, "•") + out.slice(end);
    }
  }
  return { text: out, found: found.sort((a, b) => a.start - b.start) };
}
