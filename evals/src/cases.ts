import { addDays, type CaseType, eur, type FactKey, formatDay, inr, type Money, money, type Value } from "@owed/core";

/**
 * Part A. Each case is a document as a company might write it, the truth behind it, and the right
 * answer worked out here by hand from the official text. This file never calls the rules engine.
 */
export type BenchCase = {
  id: string;
  type: CaseType;
  today: string;
  doc: string;
  /** What the person would say if asked. */
  truth: Partial<Record<FactKey, Value>>;
  want: { owed: boolean; amount?: Money };
  /** The fact it must ask for, when the document leaves it out and the answer turns on it. */
  mustAsk?: FactKey;
};
const long = (d: string) => formatDay(d);
const dash = (d: string) => {
  const [y, m, x] = d.split("-");
  return `${x}/${m}/${y}`;
};
const short = (d: string) => long(d).replace(/^(\d+) (\w{3})\w* (\d+)$/, "$1 $2 $3");
const pick = <T>(list: readonly T[], i: number): T => list[i % list.length]!;
const cases: BenchCase[] = [];
const push = (c: Omit<BenchCase, "id">) =>
  cases.push({ ...c, id: `${c.type}-${String(cases.length + 1).padStart(3, "0")}` });

// India, failed payments. RBI/2019-20/67: UPI to a person T+1, to a shop T+5, ₹100 for each day beyond.
for (let i = 0; i < 40; i++) {
  const shop = i % 2 === 1,
    back = i % 10,
    day = addDays("2026-10-03", i * 2),
    returned = addDays(day, back),
    sum = 350 + i * 137;
  const late = Math.max(0, back - (shop ? 5 : 1)),
    date = pick([long, dash, short], i)(day),
    backOn = pick([long, dash, short], i)(returned);
  const doc = pick(
    [
      `Dear customer, Rs ${sum}.00 debited from your account on ${date} for UPI ${shop ? "payment to merchant" : "transfer to a beneficiary"}. Transaction failed. Rs ${sum}.00 reversed on ${backOn}. UPI Ref 4412${100000 + i}.`,
      `UPI ${shop ? "order payment to a shop" : "transfer to a friend"}\nAmount: ₹${sum}\nDate: ${date}\nStatus: Failed. Not credited.\nCredited back: ${backOn}`,
      `Alert: INR ${sum} sent on ${date} by UPI${shop ? " (merchant)" : ""} was unsuccessful. It was returned on ${backOn}.`,
    ],
    i,
  );
  push({
    type: "payment",
    today: "2027-01-05",
    doc,
    want: { owed: late > 0, amount: inr(late * 100) },
    truth: {
      place: "IN",
      "payment.kind": shop ? "upi-merchant" : "upi-person",
      "payment.arrived": false,
      "payment.returned": true,
      "payment.returnedOn": returned,
      "payment.debitedOn": day,
      "payment.amount": inr(sum),
    },
  });
}

// Europe, delays. Regulation 261/2004 Article 7 and C-402/07: three hours, €250 / €400 / €600, half for long trips under four hours.
const ROUTES = [
  ["Frankfurt", "FRA", "Paris", "CDG", 250],
  ["Athens", "ATH", "Paris", "CDG", 400],
  ["Paris", "CDG", "New York", "JFK", 600],
  ["Madrid", "MAD", "Lisbon", "LIS", 250],
  ["Helsinki", "HEL", "Lisbon", "LIS", 400],
  ["Rome", "FCO", "Delhi", "DEL", 600],
] as const;
const DELAYS = [150, 175, 180, 185, 215, 239, 240, 310, 90, 420];
for (let i = 0; i < 60; i++) {
  const [from, a, to, b, band] = pick(ROUTES, i),
    delay = pick(DELAYS, i),
    storm = i % 9 === 4,
    day = addDays("2026-08-01", i * 2);
  const h = Math.floor(delay / 60),
    m = delay % 60,
    arrive = 9 * 60 + (i % 5) * 7,
    at = (x: number) => `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
  const owed = delay >= 180 && !storm,
    amount = band === 600 && delay < 240 ? 300 : band;
  const doc = pick(
    [
      `Flight LH ${200 + i}\n${from} (${a}) to ${to} (${b})\nDate of flight: ${long(day)}\nScheduled arrival ${at(arrive)}\nActual arrival ${at(arrive + delay)}\nWe apologise for the late arrival.`,
      `Dear passenger, your flight AF ${300 + i} from ${from} (${a}) to ${to} (${b}) on ${short(day)} arrived ${h} hours ${m} minutes late.`,
      `Delay certificate\nAirline: Lufthansa\nFlight number: LH ${400 + i}\nRoute: ${a} - ${b}\nDate: ${dash(day)}\nPlanned arrival: ${at(arrive)}\nArrived at: ${at(arrive + delay)}\nThis flight was delayed.`,
    ],
    Math.floor(i / 2),
  );
  push({
    type: "flight",
    today: "2027-01-05",
    doc,
    mustAsk: delay >= 180 ? "flight.extraordinary" : undefined,
    want: { owed, ...(owed ? { amount: eur(amount) } : {}) },
    truth: {
      "flight.problem": "late",
      "flight.day": day,
      "flight.delay": delay,
      "flight.extraordinary": storm,
      "flight.euCarrier": true,
    },
  });
}

// Europe, online returns. Directive 2011/83/EU: 14 days from delivery, and only for distance sales.
for (let i = 0; i < 30; i++) {
  const got = addDays("2026-09-01", i * 3),
    wait = pick([3, 10, 14, 15, 22], i),
    told = addDays(got, wait),
    online = i % 6 !== 5,
    sum = 19 + i * 11,
    owed = wait <= 14 && online;
  const doc = `Store: Fern & Field\n${online ? `Online order FF-${1000 + i}` : "Till receipt, in-store purchase"}\nOrder date: ${long(addDays(got, -4))}\nTotal paid: €${sum}.00\nDelivered on ${long(got)}\nReturn requested on ${long(told)}`;
  push({
    type: "refund",
    today: "2027-01-05",
    doc,
    mustAsk: online && wait <= 14 ? "shop.sentBack" : undefined,
    want: { owed, ...(owed ? { amount: eur(sum) } : {}) },
    truth: {
      place: "EU",
      "shop.problem": "returned",
      "shop.online": online,
      "shop.receivedOn": got,
      "shop.cancelledOn": told,
      "shop.sentBack": true,
      "shop.refunded": false,
      "shop.price": eur(sum),
    },
  });
}

// India, orders. E-Commerce Rules 6(3): not as agreed. Disliking the food is not a ground.
for (let i = 0; i < 30; i++) {
  const day = addDays("2026-11-01", i),
    sum = 80 + i * 9,
    kind = pick(["missing", "wrong", "dislike"] as const, i),
    refunded = i % 10 === 9,
    owed = kind !== "dislike" && !refunded;
  const line = {
    missing: `Missing: butter naan and dal. They cost ₹${sum}.00`,
    wrong: `You sent the wrong item. Item total ₹${sum}.00`,
    dislike: `The curry was too salty for me. Item total ₹${sum}.00`,
  }[kind];
  push({
    type: "order",
    today: "2027-01-05",
    doc: `App: Lunch Lane\nOrder date: ${long(day)}\n${line}`,
    mustAsk: kind === "dislike" ? undefined : "order.refunded",
    want: { owed, ...(owed ? { amount: inr(sum) } : {}) },
    truth: {
      place: "IN",
      "order.problem": kind,
      "order.day": day,
      "order.value": inr(sum),
      "order.refunded": refunded,
    },
  });
}

// India, card fraud. 2017 circular: 3 working days nothing to pay, 4 to 7 capped. From 1 January 2027: five calendar days.
const FRAUD: [charge: string, alert: string, told: string, sum: number, lost: number | null][] = [
  ["2026-11-02", "2026-11-02", "2026-11-05", 30000, 0],
  ["2026-11-02", "2026-11-02", "2026-11-06", 30000, 10000],
  ["2026-11-02", "2026-11-02", "2026-11-10", 30000, 10000],
  ["2026-11-02", "2026-11-02", "2026-11-11", 30000, null],
  ["2026-11-02", "2026-11-02", "2026-11-06", 7000, 7000],
  ["2026-11-13", "2026-11-13", "2026-11-18", 45000, 0],
  ["2027-01-01", "2027-01-01", "2027-01-06", 30000, 0],
  ["2027-01-01", "2027-01-01", "2027-01-07", 30000, null],
  ["2026-12-31", "2026-12-31", "2027-01-04", 30000, 0],
  ["2027-01-10", "2027-01-10", "2027-01-15", 52000, 0],
];
for (let i = 0; i < 20; i++) {
  const [day, alert, told, sum, lost] = pick(FRAUD, i),
    shared = i >= 15,
    owed = lost !== null && !shared;
  push({
    type: "charge",
    today: "2027-02-10",
    doc: `Bank: Northgate Bank\n₹${sum}.00 debited on ${pick([long, short], i)(day)} at an online store.\nI did not make this payment.`,
    mustAsk: "charge.shared",
    want: { owed, ...(owed ? { amount: inr(sum - lost!) } : {}) },
    truth: {
      place: "IN",
      "charge.kind": "fraud",
      "charge.shared": shared,
      "charge.day": day,
      "charge.alertOn": alert,
      "charge.reported": true,
      "charge.reportedOn": told,
      "charge.amount": inr(sum),
      "charge.account": "savings",
    },
  });
}

// Invoices. The contract sets the sum. Directive 2011/7/EU adds €40 when an EU business pays late.
for (let i = 0; i < 30; i++) {
  const due = addDays("2026-11-20", i * 3),
    business = i % 4 !== 3,
    paid = i % 10 === 8,
    sum = 400 + i * 85,
    late = "2027-01-05" > due && !paid,
    owed = late;
  const doc = `INVOICE ${100 + i}\nBill to: Harbour Studio\nInvoice date: ${long(addDays(due, -30))}\nAmount due: €${sum}.00\nPayment is due within 30 days.\nDue date: ${pick([long, short], i)(due)}`;
  push({
    type: "invoice",
    today: "2027-01-05",
    doc,
    mustAsk: late ? "promise.paid" : undefined,
    want: { owed, ...(owed ? { amount: money(sum * 100 + (business ? 4000 : 0), "EUR") } : {}) },
    truth: {
      place: "EU",
      "invoice.business": business,
      "invoice.workDone": true,
      "promise.exists": true,
      "promise.paid": paid,
      "promise.dueOn": due,
      "promise.amount": eur(sum),
    },
  });
}

// Faulty goods. EU: two years. India online: we answer yes only in the first 30 days.
for (let i = 0; i < 30; i++) {
  const eu = i % 2 === 0,
    got = "2026-10-01",
    gap = eu ? pick([200, 729, 730, 731, 900], i / 2) : pick([5, 30, 31, 90, 12], (i - 1) / 2),
    start = eu ? addDays("2026-12-20", -gap) : got,
    fault = addDays(start, gap),
    dropped = i % 7 === 6,
    owed = !dropped && gap <= (eu ? 730 : 30),
    sum = 60 + i * 20;
  const doc = `Seller: Volt Corner\nOnline order VC-${300 + i}\nOrder date: ${long(addDays(start, -3))}\nTotal paid: ${eu ? "€" : "₹"}${sum}.00\nDelivered on ${long(start)}\nThe kettle is faulty. Fault reported ${long(fault)}`;
  push({
    type: "product",
    today: "2027-01-05",
    doc,
    mustAsk: gap <= (eu ? 730 : 30) ? "product.misused" : undefined,
    want: { owed, ...(owed && !eu ? { amount: inr(sum) } : {}) },
    truth: {
      place: eu ? "EU" : "IN",
      "shop.online": true,
      "product.faulty": true,
      "product.misused": dropped,
      "product.fixed": false,
      "shop.boughtOn": addDays(start, -3),
      "shop.receivedOn": start,
      "product.faultOn": fault,
      "shop.price": eu ? eur(sum) : inr(sum),
    },
  });
}
export const CASES: readonly BenchCase[] = cases;
