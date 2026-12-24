import { airportByCode } from "./airports";
import { type Day, parseDay } from "./dates";
import type { CaseType, FactKey, Value } from "./facts";
import { guess, type TextModel } from "./model";
import { parseMoney } from "./money";

export type Found = { key: FactKey; value: Value; start: number; end: number };
export type Reading = { type: CaseType | null; confidence: number; facts: Found[] };

/** Airlines by IATA prefix: name, and whether EC 261 treats them as an EU carrier. */
export const AIRLINES: Record<string, [string, boolean]> = {
  AF: ["Air France", true],
  KL: ["KLM", true],
  LH: ["Lufthansa", true],
  LX: ["Swiss", true],
  OS: ["Austrian", true],
  SN: ["Brussels Airlines", true],
  IB: ["Iberia", true],
  VY: ["Vueling", true],
  FR: ["Ryanair", true],
  W6: ["Wizz Air", true],
  TP: ["TAP Air Portugal", true],
  SK: ["SAS", true],
  AY: ["Finnair", true],
  EI: ["Aer Lingus", true],
  AZ: ["ITA Airways", true],
  LO: ["LOT", true],
  A3: ["Aegean", true],
  DY: ["Norwegian", true],
  EW: ["Eurowings", true],
  AI: ["Air India", false],
  "6E": ["IndiGo", false],
  SG: ["SpiceJet", false],
  QP: ["Akasa Air", false],
  IX: ["Air India Express", false],
  BA: ["British Airways", false],
  VS: ["Virgin Atlantic", false],
  U2: ["easyJet", false],
  EK: ["Emirates", false],
  EY: ["Etihad", false],
  QR: ["Qatar Airways", false],
  TK: ["Turkish Airlines", false],
  SQ: ["Singapore Airlines", false],
  UA: ["United", false],
  AA: ["American Airlines", false],
  DL: ["Delta", false],
  WN: ["Southwest", false],
  B6: ["JetBlue", false],
  AC: ["Air Canada", false],
};

const HINTS: Record<CaseType, [RegExp, number][]> = {
  flight: [
    [/\b(flight|boarding pass|airline|airways|e-?ticket|PNR)\b/gi, 2],
    [/\b(departure|arrival|gate|cabin|delayed)\b/gi, 1],
    [/उड़ान/g, 3],
  ],
  payment: [
    [/\b(UPI|IMPS|UTR|NEFT|ATM)\b/gi, 2],
    [/\b(debited|transaction failed|payment failed|reversal|beneficiary)\b/gi, 2],
    [/भुगतान/g, 2],
  ],
  charge: [
    [/\b(unauthori[sz]ed|not made by you|did not make|charged twice|duplicate charge|fraud)\b/gi, 4],
    [/\b(statement|card ending)\b/gi, 1],
  ],
  refund: [
    [/\brefund(ed|s)?\b/gi, 2],
    [/\breturn (requested|request|accepted|received)\b/gi, 2],
    [/\b(return(ed)?|cancel(led)?|dispatched|not delivered)\b/gi, 1],
  ],
  order: [
    [/\b(zomato|swiggy|blinkit|zepto|instamart|doordash|uber ?eats|deliveroo)\b/gi, 3],
    [/\b(missing|wrong item|restaurant|delivery partner)\b/gi, 2],
  ],
  product: [
    [/\b(warranty|guarantee|defect(ive)?|faulty|stopped working|repair|not turning on)\b/gi, 3],
    [/\b(serial|model)\b/gi, 1],
  ],
  deposit: [[/\b(security deposit|tenan(t|cy)|landlord|lease|rent(al)? agreement)\b/gi, 3]],
  invoice: [
    [/\binvoice\b/gi, 2],
    [/\b(net \d+|bill to|amount due|payment terms|overdue)\b/gi, 2],
  ],
};

/** Counts telling words. Bills and bank messages use fixed phrases, so this settles most documents. */
export function byWords(text: string): { type: CaseType | null; confidence: number } {
  const scores = (Object.keys(HINTS) as CaseType[])
    .map((type) => ({
      type,
      score: HINTS[type].reduce((n, [re, w]) => n + Math.min(4, text.match(re)?.length ?? 0) * w, 0),
    }))
    .sort((a, b) => b.score - a.score);
  const [first, second] = scores;
  if (!first || first.score < 2) return { type: null, confidence: 0 };
  return { type: first.type, confidence: Math.min(0.99, (first.score - (second?.score ?? 0) * 0.5) / first.score) };
}

/** Telling words first. A trained model, when given, reads what they miss, such as a message in someone's own words. */
export function classify(text: string, model?: TextModel): { type: CaseType | null; confidence: number } {
  const known = byWords(text);
  if (known.type || !model || !text.trim()) return known;
  const { label, sure } = guess(model, text);
  return sure >= model.limit ? { type: label as CaseType, confidence: sure } : known;
}

/**
 * Photos often turn a nought into the letter o, or a nine into g in a time. This puts such digits back.
 * It changes only a character that sits inside a number, and never the length, so word positions still fit.
 */
export const fixDigits = (text: string): string =>
  text
    .replace(/(?<![\p{L}\d])[\dogOl]{1,2}[:.][\dogOl]{2}(?![\p{L}\d])/gu, (t) =>
      /\d/.test(t) ? t.replace(/[oO]/g, "0").replace(/g/g, "9").replace(/l/g, "1") : t,
    )
    .replace(/(?<![\p{L}\d])[\doO][\doO.,]*(?![\p{L}\d])/gu, (t) => (/\d/.test(t) ? t.replace(/[oO]/g, "0") : t))
    .replace(/(?<=\d[.,]?)[lI](?=[.,]?\d)/g, "1");

// A number that runs into a letter was misread. Better to ask than to take the half that was legible.
const MONEY = String.raw`(?:₹|Rs\.?|INR|€|EUR|£|GBP|\$|USD)\s?\d(?:[\d,.]*\d)?(?![\dA-Za-z]|[.,]\d)|\d[\d,.]*\s?(?:€|EUR|USD|INR|GBP)`;
const DATE = String.raw`\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?[\s\-/.]+[A-Za-z]{3,9}\.?[\s,\-/.]+'?\d{2,4}|[A-Za-z]{3,9}\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}`;
const TIME = String.raw`\d{1,2}:\d{2}(?:\s?[ap]m)?`;

class Reader {
  readonly facts: Found[] = [];
  constructor(
    private readonly text: string,
    private readonly monthFirst: boolean,
  ) {}
  put(key: FactKey, value: Value | null | undefined, start: number, end: number) {
    if (value === null || value === undefined || this.facts.some((f) => f.key === key)) return;
    this.facts.push({ key, value, start, end });
  }
  /** Finds the value that follows a label on the same or next line. */
  after(label: string, value: string, reach = 40) {
    const m = new RegExp(`(?:${label})(?<gap>[^\\n]{0,${reach}}?\\n?[^\\n]{0,${reach}}?)(?<v>${value})`, "i").exec(
      this.text,
    );
    const v = m?.groups?.v;
    if (!m || !v) return null;
    const start = m.index + m[0].length - v.length;
    return { text: v, start, end: start + v.length };
  }
  money(key: FactKey, label: string) {
    const hit = this.after(label, MONEY);
    if (hit) this.put(key, parseMoney(hit.text), hit.start, hit.end);
  }
  day(key: FactKey, label: string) {
    const hit = this.after(label, DATE);
    if (hit) this.put(key, parseDay(hit.text, this.monthFirst), hit.start, hit.end);
  }
  match(key: FactKey, re: RegExp, value: (m: RegExpExecArray) => Value | null | undefined) {
    const m = re.exec(this.text);
    if (m) this.put(key, value(m), m.index, m.index + m[0].length);
  }
  get = (key: FactKey) => this.facts.find((f) => f.key === key);
}

const clock = (t: string) => {
  const m = t.match(/(\d{1,2}):(\d{2})\s?([ap]m)?/i);
  if (!m) return null;
  const pm = m[3]?.toLowerCase();
  return ((Number(m[1]) % (pm ? 12 : 24)) + (pm === "pm" ? 12 : 0)) * 60 + Number(m[2]);
};

function readFlight(r: Reader, text: string) {
  r.match("flight.number", /\b(?!(?:NO|ON|AT|IN)\s)([A-Z][A-Z0-9]|\d[A-Z])\s?(\d{2,4})\b(?!:)/, (m) =>
    AIRLINES[m[1]!] ? `${m[1]} ${m[2]}` : null,
  );
  // An airline we do not know still counts when the document labels the number.
  r.match(
    "flight.number",
    /(?<=\bflight\b\W{0,3}(?:no\.?|number)?\W{0,3})([A-Z][A-Z0-9]|\d[A-Z])\s?(\d{2,4})\b/i,
    (m) => `${m[1]!.toUpperCase()} ${m[2]}`,
  );
  const flight = r.get("flight.number");
  const airline = flight && AIRLINES[String(flight.value).split(" ")[0]!];
  if (flight && airline) {
    r.put("company", airline[0], flight.start, flight.end);
    r.put("flight.euCarrier", airline[1], flight.start, flight.end);
  }
  const route = [
    ...text.matchAll(
      /\(([A-Z]{3})\)|\b([A-Z]{3})(?=\s?(?:→|->|–|-|to)\s?\(?[A-Z]{3}\b)|(?<=\b[A-Z]{3}\s?(?:→|->|–|-|to)\s?)([A-Z]{3})\b/g,
    ),
  ]
    .map((m) => ({ airport: airportByCode(m[1] ?? m[2] ?? m[3] ?? ""), start: m.index, end: m.index + m[0].length }))
    .filter((x) => x.airport);
  const [from, ...rest] = route;
  const to = rest.findLast((x) => x.airport?.code !== from?.airport?.code);
  if (from && to) {
    r.put("flight.from", from.airport, from.start, from.end);
    r.put("flight.to", to.airport, to.start, to.end);
  }
  r.day("flight.day", "date of (?:flight|travel)|flight date|departure|departs|date|on");
  if (/\bcancel(l?ed|lation)\b/i.test(text)) r.match("flight.problem", /\bcancel(l?ed|lation)\b/i, () => "cancelled");
  else if (/denied boarding|refused boarding/i.test(text))
    r.match("flight.problem", /denied boarding|refused boarding/i, () => "denied");
  else r.match("flight.problem", /\b(delay(ed)?|late)\b/i, () => "late");
  const planned = r.after("(?:scheduled|planned) arrival|sta\\b", TIME),
    actual = r.after("actual arrival|arrived(?: at)?|ata\\b|doors opened", TIME);
  if (planned && actual) {
    const minutes = (clock(actual.text)! - clock(planned.text)! + 1440) % 1440;
    r.put("flight.delay", minutes, actual.start, actual.end);
  }
  r.match(
    "flight.delay",
    /(\d{1,2})\s?h(?:ours?|rs?)?\s?(?:and\s)?(?:(\d{1,2})\s?m(?:in(?:ute)?s?)?)?\s*(?:late|delay)/i,
    (m) => Number(m[1]) * 60 + Number(m[2] ?? 0),
  );
  r.money("flight.price", "total(?: fare| paid)?|ticket price|amount paid");
  r.money("flight.baseFare", "base fare|basic fare");
}

function readPayment(r: Reader, text: string) {
  r.match("payment.kind", /\bATM\b|\bIMPS\b|\bUPI\b|\bwallet\b/i, (m) => {
    const word = m[0].toUpperCase();
    if (word === "UPI")
      return /merchant|paid to|order|store|shop|bill/i.test(text) && !/beneficiary|friend|transfer to/i.test(text)
        ? "upi-merchant"
        : "upi-person";
    return word === "ATM" ? "atm" : word === "IMPS" ? "imps" : "wallet";
  });
  r.money("payment.amount", "debited(?: by| with| for)?|amount|paid|sent");
  r.match("payment.amount", new RegExp(`(?:${MONEY})(?=[^\\n]{0,30}debited)`, "i"), (m) => parseMoney(m[0]));
  r.day("payment.debitedOn", "debited|paid on|sent on|date|on");
  r.match(
    "payment.arrived",
    /\b(not (?:been )?(?:credited|received)|failed|unsuccessful|cash not dispensed|declined)\b/i,
    () => false,
  );
  r.match(
    "payment.reference",
    /\b(?:UTR|UPI ref(?:erence)?|RRN|ref(?:erence)?)\W{0,3}(?:no\.?|number|id)?\W{0,3}([A-Z0-9]{8,22})\b/i,
    (m) => m[1],
  );
  const back = r.after("reversed|refunded|credited back|returned", DATE);
  if (back) {
    r.put("payment.returnedOn", parseDay(back.text), back.start, back.end);
    r.put("payment.returned", true, back.start, back.end);
  }
}

function readShop(r: Reader, type: CaseType) {
  r.day(
    type === "order" ? "order.day" : "shop.boughtOn",
    "order(?:ed)?(?: date| on| placed on)?|purchase(?:d on| date)|invoice date|date",
  );
  if (type === "order") {
    r.money("order.value", "missing[^\\n]{0,30}|not received[^\\n]{0,30}|item total");
    r.match("order.items", /(?:missing|not received|did not get|didn't get)[:\s]+(?:the\s)?([^\n.,(₹]{3,50})/i, (m) =>
      m[1]!.trim(),
    );
    r.match(
      "order.problem",
      /\bmissing\b|not received|did(?:n't| not) get|wrong (?:item|order)|\b(?:spilled|stale|damaged|leaking)\b/i,
      (m) => (/wrong/i.test(m[0]) ? "wrong" : /spill|stale|damag|leak/i.test(m[0]) ? "bad" : "missing"),
    );
    return;
  }
  r.money("shop.price", "refund(?: amount| of)?|order total|total(?: paid)?|amount paid|price");
  r.day("shop.receivedOn", "delivered(?: on)?|received(?: on)?");
  if (type === "product") {
    r.match(
      "product.faulty",
      /\b(defective|faulty|stopped working|not turning on|broken|does not work)\b/i,
      () => true,
    );
    r.day("product.faultOn", "stopped working|fault(?: reported)?|since|problem started");
    return;
  }
  r.match(
    "shop.problem",
    /refund (?:has been |is )?(?:approved|initiated|accepted)|will be refunded|never arrived|not delivered|return(?:ed)? (?:received|accepted)|cancelled/i,
    (m) => (/arrived|delivered/i.test(m[0]) ? "undelivered" : /refund/i.test(m[0]) ? "agreed" : "returned"),
  );
  r.match("shop.online", /\b(online order|order (?:no|number|id)|web order|app order)\b/i, () => true);
  r.match("shop.online", /\b(in-store purchase|till receipt|store receipt|bought in store)\b/i, () => false);
  r.day("shop.cancelledOn", "cancelled on|return (?:requested|request received|received)(?: on)?");
  r.day("shop.dueBy", "deliver(?:y|ed)? (?:by|before|expected)|estimated delivery|arriving");
}

function readPromise(r: Reader, type: CaseType) {
  r.money(
    "promise.amount",
    type === "deposit" ? "deposit(?: amount| of)?" : "(?:total|amount|balance) due|grand total|total",
  );
  r.day(
    "promise.dueOn",
    type === "deposit" ? "return(?:ed)? (?:by|on or before)|within[^\\n]{0,40}by" : "due(?: date| by| on)?|payable by",
  );
  r.match(
    "promise.quote",
    /[^\n.]*(?:shall be returned|will be returned|payment is due|payable within|due within)[^\n.]*\.?/i,
    (m) => m[0].trim(),
  );
  if (r.get("promise.quote") || r.get("promise.dueOn")) {
    const proof = (r.get("promise.quote") ?? r.get("promise.dueOn"))!;
    r.put("promise.exists", true, proof.start, proof.end);
  }
}

const COMPANIES =
  /\b(Zomato|Swiggy|Blinkit|Zepto|Instamart|Amazon|Flipkart|Myntra|Meesho|Ajio|Nykaa|Croma|HDFC Bank|ICICI Bank|SBI|State Bank of India|Axis Bank|Kotak|Paytm|PhonePe|Google Pay|PayPal|eBay|Zalando|Walmart|Target|Best Buy|DoorDash|Uber Eats|Deliveroo)\b/;

/** Reads facts with plain patterns. Every fact carries the position it came from. */
export function readFacts(text: string, hint?: CaseType | null, model?: TextModel): Reading {
  const kind = classify(text, model);
  const type = hint ?? kind.type;
  const monthFirst = /\$|USD/.test(text) && !/₹|€/.test(text);
  const r = new Reader(text, monthFirst);
  if (type === "flight") readFlight(r, text);
  if (type === "payment") readPayment(r, text);
  if (type === "refund" || type === "order" || type === "product") readShop(r, type);
  if (type === "deposit" || type === "invoice") readPromise(r, type);
  if (type === "charge") {
    r.money("charge.amount", "charged?|debited|amount|spent");
    r.day("charge.day", "charged?(?: on)?|transaction date|debited|on|date");
    r.match("charge.kind", /unauthori[sz]ed|did not make|not made by|fraud|twice|duplicate/i, (m) =>
      /twice|duplicate/i.test(m[0]) ? "double" : "fraud",
    );
  }
  r.match("company", COMPANIES, (m) => m[1]);
  r.match(
    "company",
    /(?<=^(?:airline|operated by|bank|sold by|seller|store|merchant|landlord|app)\s*:\s*)[^\n]{2,50}/im,
    (m) => m[0].trim(),
  );
  if (type === "invoice") r.match("company", /bill(?:ed)? to\s*:?\s*\n?\s*([^\n]{2,50})/i, (m) => m[1]!.trim());
  if (type && type !== "flight" && /₹|\bINR\b|\bRs\b/.test(text)) r.match("place", /₹|\bINR\b|\bRs\b/, () => "IN");
  if (type && type !== "flight" && /€|\bEUR\b/.test(text)) r.match("place", /€|\bEUR\b/, () => "EU");
  if (type && type !== "flight" && /\$|\bUSD\b/.test(text)) r.match("place", /\$|\bUSD\b/, () => "US");
  return { type, confidence: hint ? 1 : kind.confidence, facts: r.facts };
}

/** Finds an exact quote in the text. This is how a model's answer earns the right to be a fact. */
export function locate(text: string, quote: string): { start: number; end: number } | null {
  const words = quote
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words[0]) return null;
  const m = new RegExp(words.join("\\s+"), "i").exec(text);
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}
export const latestDay = (text: string): Day | null =>
  [...text.matchAll(new RegExp(DATE, "g"))]
    .map((m) => parseDay(m[0]))
    .filter((d) => d !== null)
    .sort()
    .at(-1) ?? null;
