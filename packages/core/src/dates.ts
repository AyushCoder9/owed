/** Calendar dates are "YYYY-MM-DD" strings, so a time zone can never shift them. */
export type Day = string;
/** Which days count when a rule says "working" or "business" days. */
export type Calendar = "calendar" | "in-bank" | "us-business" | "weekdays";

const MS = 86_400_000;
const toMs = (d: Day) => Date.parse(`${d.slice(0, 10)}T00:00:00Z`);
const toDay = (ms: number): Day => new Date(ms).toISOString().slice(0, 10);

export function isDay(s: unknown): s is Day {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toMs(s)) && toDay(toMs(s)) === s;
}
export const addDays = (d: Day, n: number): Day => toDay(toMs(d) + n * MS);
export const daysBetween = (from: Day, to: Day) => Math.round((toMs(to) - toMs(from)) / MS);

const weekday = (d: Day) => new Date(toMs(d)).getUTCDay();
const nthOfMonth = (d: Day) => Math.ceil(Number(d.slice(8, 10)) / 7);
const lastOfMonth = (d: Day) => addDays(d, 7).slice(5, 7) !== d.slice(5, 7);

/** US federal holidays (5 U.S.C. 6103), including the weekday they are observed on. */
export function isUsHoliday(d: Day): boolean {
  const md = d.slice(5);
  const wd = weekday(d);
  const fixed = ["01-01", "06-19", "07-04", "11-11", "12-25"];
  if (fixed.includes(md)) return true;
  if (wd === 1 && fixed.includes(addDays(d, -1).slice(5))) return true;
  if (wd === 5 && fixed.includes(addDays(d, 1).slice(5))) return true;
  const month = md.slice(0, 2);
  const nth = nthOfMonth(d);
  if (wd === 1) {
    if (nth === 3 && (month === "01" || month === "02")) return true;
    if (month === "05" && lastOfMonth(d)) return true;
    if (nth === 1 && month === "09") return true;
    if (nth === 2 && month === "10") return true;
  }
  return wd === 4 && nth === 4 && month === "11";
}

export function isWorkingDay(d: Day, calendar: Calendar): boolean {
  const wd = weekday(d);
  if (calendar === "calendar") return true;
  // Indian banks close on Sundays and the second and fourth Saturdays. Local holidays vary by
  // branch and are not modelled: they only ever give the customer more time, never less.
  if (calendar === "in-bank") return !(wd === 0 || (wd === 6 && [2, 4].includes(nthOfMonth(d))));
  if (wd === 0 || wd === 6) return false;
  return calendar === "weekdays" || !isUsHoliday(d);
}

/** Days after `from`, up to and including `to`. The starting day itself is never counted. */
export function countDays(from: Day, to: Day, calendar: Calendar): number {
  const span = daysBetween(from, to);
  if (calendar === "calendar" || span <= 0) return span;
  let n = 0;
  for (let i = 1; i <= span; i++) if (isWorkingDay(addDays(from, i), calendar)) n++;
  return n;
}

/** The day on which `n` counted days after `from` are complete. */
export function dueDay(from: Day, n: number, calendar: Calendar): Day {
  if (calendar === "calendar") return addDays(from, n);
  let d = from;
  for (let left = n; left > 0; ) {
    d = addDays(d, 1);
    if (isWorkingDay(d, calendar)) left--;
  }
  return d;
}

export const formatDay = (d: Day, locale = "en-GB") =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(toMs(d));

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const pad = (n: number | string) => String(n).padStart(2, "0");

/** Reads "3 Dec 2026", "Dec 3, 2026", "2026-12-03" and "03/12/2026". Day comes first unless told otherwise. */
export function parseDay(text: string, monthFirst = false): Day | null {
  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  let day: string | undefined;
  if (iso) day = iso[0];
  const dmy = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?[\s\-/.]+([A-Za-z]{3})[a-z]*\.?[\s,\-/.]+'?(\d{4}|\d{2})\b/);
  const mdy = text.match(/\b([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/);
  const num = text.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/);
  const year = (y: string) => (y.length === 2 ? `20${y}` : y);
  const month = (m: string) => MONTHS.indexOf(m.toLowerCase()) + 1;
  if (!day && dmy && month(dmy[2]!)) day = `${year(dmy[3]!)}-${pad(month(dmy[2]!))}-${pad(dmy[1]!)}`;
  if (!day && mdy && month(mdy[1]!)) day = `${mdy[3]}-${pad(month(mdy[1]!))}-${pad(mdy[2]!)}`;
  if (!day && num)
    day = `${year(num[3]!)}-${pad(monthFirst ? num[1]! : num[2]!)}-${pad(monthFirst ? num[2]! : num[1]!)}`;
  return isDay(day) ? day : null;
}
