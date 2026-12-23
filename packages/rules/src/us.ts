import {
  airportIn,
  all,
  any,
  atLeast,
  daysOver,
  daysWithin,
  is,
  money,
  oneOf,
  type Rule,
  type Source,
} from "@owed/core";

const src = (
  reference: string,
  cfr: string,
  quote: string,
  copy: string,
  publisher = "US Department of Transportation",
): Source => ({
  publisher,
  reference,
  url: `https://www.law.cornell.edu/cfr/text/${cfr}`,
  quote,
  checkedOn: "2026-12-23",
  copy,
});
const US = ["US", "PR", "VI", "GU", "AS", "MP"];
const from = airportIn("flight.from", "the United States", US);
const to = airportIn("flight.to", "the United States", US);
const CFPB = "US Consumer Financial Protection Bureau";

export const unitedStates: Rule[] = [
  {
    id: "us.dot.refund",
    family: "us.dot.refund",
    types: ["flight"],
    title: { en: "Refund when you decline a changed flight", hi: "बदली उड़ान न लेने पर रिफ़ंड" },
    inForce: { from: "2024-10-28", to: null },
    datedBy: "flight.day",
    source: src(
      "14 CFR 260.6(a)",
      "14/260.6",
      "must provide a full and prompt refund of the airfare, including any taxes and ancillary fees",
      "us-14cfr260-6.txt",
    ),
    scope: any(from, to),
    when: all(
      any(
        is("flight.problem", "cancelled"),
        all(
          is("flight.problem", "late"),
          any(atLeast("flight.delay", 360), all(from, to, atLeast("flight.delay", 180))),
        ),
      ),
      is("flight.travelled", false),
      is("flight.refunded", false),
    ),
    amount: (f) => ({
      sure: f.money("flight.price"),
      steps: [
        {
          text: { en: "Full fare, taxes and extras", hi: "पूरा किराया, कर और अतिरिक्त शुल्क" },
          amount: f.money("flight.price"),
        },
      ],
    }),
    remedy: { en: "Refund the fare in money.", hi: "किराया पैसे में लौटाएँ।" },
    payWithin: { days: 7, calendar: "us-business" },
    slot: "fare",
    notes: [
      {
        en: "This is a refund for not travelling. US law sets no fixed payment for delay.",
        hi: "यह यात्रा न करने का रिफ़ंड है। अमेरिका में देरी पर तय मुआवज़ा नहीं है।",
      },
      {
        en: "Seven business days applies to credit cards. Other payments can take 20 calendar days.",
        hi: "क्रेडिट कार्ड पर सात कार्य दिवस। अन्य भुगतान में 20 दिन लग सकते हैं।",
      },
    ],
  },
  {
    id: "us.ftc.undelivered",
    family: "us.ftc.undelivered",
    types: ["refund"],
    title: { en: "Online order not shipped on time", hi: "ऑनलाइन ऑर्डर समय पर नहीं भेजा" },
    inForce: { from: "2014-12-08", to: null },
    datedBy: "shop.boughtOn",
    source: src(
      "16 CFR 435.2(c)",
      "16/435.2",
      "To fail to deem an order cancelled and to make a prompt refund to the buyer whenever:",
      "us-16cfr435-2.txt",
      "US Federal Trade Commission",
    ),
    scope: is("place", "US"),
    when: all(
      is("shop.problem", "undelivered"),
      is("shop.online", true),
      is("shop.agreedToWait", false),
      is("shop.refunded", false),
      daysOver("shop.dueBy", "today", 0),
    ),
    amount: (f) => ({
      sure: f.money("shop.price"),
      steps: [{ text: { en: "What you paid", hi: "आपका भुगतान" }, amount: f.money("shop.price") }],
    }),
    remedy: { en: "Cancel the order and refund it.", hi: "ऑर्डर रद्द कर रिफ़ंड दें।" },
    payWithin: { days: 7, calendar: "us-business" },
    slot: "goods",
    notes: [
      {
        en: "The rule is about shipping, not arrival. If they can show it shipped, dispute it with the carrier or your card.",
        hi: "नियम भेजने के बारे में है, पहुँचने के नहीं।",
      },
    ],
  },
  {
    id: "us.regz.billing-error",
    family: "us.regz.billing-error",
    types: ["charge"],
    title: { en: "Credit card billing error", hi: "क्रेडिट कार्ड बिल में ग़लती" },
    inForce: { from: "2011-12-30", to: null },
    datedBy: "charge.day",
    source: src(
      "12 CFR 1026.13, Regulation Z",
      "12/1026.13",
      "no later than 60 days after the creditor transmitted the first periodic statement that reflects the alleged billing error",
      "us-12cfr1026-13.txt",
      CFPB,
    ),
    scope: all(is("place", "US"), is("charge.credit", true)),
    when: all(
      oneOf("charge.kind", "fraud", "double"),
      daysWithin("charge.statementOn", { when: "charge.reported", on: "charge.reportedOn" }, 60),
    ),
    amount: (f) => ({
      sure: f.money("charge.amount"),
      steps: [{ text: { en: "The disputed charge", hi: "विवादित चार्ज" }, amount: f.money("charge.amount") }],
    }),
    remedy: { en: "Correct the bill and any fees caused by it.", hi: "बिल और उससे जुड़े शुल्क ठीक करें।" },
    payWithin: { days: 90, calendar: "calendar" },
    slot: "charge",
    notes: [
      {
        en: "Send the notice in writing to the billing-error address on your statement.",
        hi: "स्टेटमेंट पर दिए पते पर लिखित में भेजें।",
      },
    ],
  },
  {
    id: "us.rege.unauthorised",
    family: "us.rege.unauthorised",
    types: ["charge"],
    title: { en: "Payment from your bank account you did not make", hi: "खाते से भुगतान जो आपने नहीं किया" },
    inForce: { from: "2011-12-30", to: null },
    datedBy: "charge.day",
    source: src(
      "12 CFR 1005.6(b), Regulation E",
      "12/1005.6",
      "the consumer's liability shall not exceed the lesser of $50 or the amount of unauthorized transfers that occur before notice to the financial institution.",
      "us-12cfr1005-6.txt",
      CFPB,
    ),
    scope: all(is("place", "US"), is("charge.credit", false)),
    when: all(
      is("charge.kind", "fraud"),
      daysWithin("charge.statementOn", { when: "charge.reported", on: "charge.reportedOn" }, 60),
    ),
    amount: (f) => {
      const taken = f.money("charge.amount");
      const cap =
        f.days("charge.alertOn", { when: "charge.reported", on: "charge.reportedOn" }, "us-business") <= 2
          ? 5000
          : 50000;
      const yours = Math.min(cap, taken.minor);
      return {
        sure: money(taken.minor - yours, taken.currency),
        upTo: taken,
        steps: [
          { text: { en: "Amount taken", hi: "कटी राशि" }, amount: taken },
          {
            text: {
              en: `The bank may leave you with up to $${cap / 100} if a card or code was lost or stolen`,
              hi: `कार्ड या कोड खोने पर बैंक $${cap / 100} तक आप पर छोड़ सकता है`,
            },
            amount: money(-yours, taken.currency),
          },
        ],
      };
    },
    remedy: { en: "Investigate within 10 business days and return the money.", hi: "10 कार्य दिवस में जाँच कर पैसा लौटाएँ।" },
    payWithin: { days: 10, calendar: "us-business" },
    slot: "charge",
  },
];
