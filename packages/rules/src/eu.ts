import {
  airportIn,
  all,
  any,
  atLeast,
  type Cond,
  daysOver,
  daysWithin,
  eur,
  type Facts,
  is,
  moreThan,
  type Rule,
  type Source,
  times,
} from "@owed/core";
import { EC261_AREA, EU_AIRPORTS } from "./places";

const CHECKED = "2026-12-23";
const REFORM = "2027-10-23";

const scope: Cond = any(
  airportIn("flight.from", "the EU, Iceland, Norway or Switzerland", EU_AIRPORTS),
  all(airportIn("flight.to", "the EU, Iceland, Norway or Switzerland", EU_AIRPORTS), is("flight.euCarrier", true)),
);
const src = (
  reference: string,
  quote: string,
  copy: string,
  url = "https://eur-lex.europa.eu/eli/reg/2004/261/oj",
): Source => ({
  publisher: "European Union",
  reference,
  url,
  quote,
  checkedOn: CHECKED,
  copy,
});
const NEW = "https://eur-lex.europa.eu/eli/reg/2026/2202/oj";

const inside = (f: Facts) =>
  (["flight.from", "flight.to"] as const).every((k) =>
    (EC261_AREA as readonly string[]).includes((f.get(k) as { country: string }).country),
  );

/** Article 7(1). `halvedUnder` is the arrival delay below which the airline may pay half. */
function band(f: Facts, halvedUnder: (band: 0 | 1 | 2) => number | null) {
  const km = f.km();
  const b = km <= 1500 ? 0 : inside(f) || km <= 3500 ? 1 : 2;
  const full = eur([250, 400, 600][b]!);
  const limit = halvedUnder(b);
  const steps = [
    {
      text: {
        en: `${km.toLocaleString("en")} km, so the fixed sum is €${full.minor / 100}`,
        hi: `${km.toLocaleString("en")} किमी, इसलिए तय राशि €${full.minor / 100}`,
      },
      amount: full,
    },
  ];
  if (limit !== null && f.number("flight.delay") < limit) {
    const half = { ...full, minor: full.minor / 2 };
    return {
      sure: half,
      upTo: full,
      steps: [
        ...steps,
        {
          text: {
            en: `You arrived under ${limit / 60} hours late, so the airline may pay half`,
            hi: `${limit / 60} घंटे से कम देरी, इसलिए एयरलाइन आधा दे सकती है`,
          },
          amount: { ...full, minor: -full.minor / 2 },
        },
      ],
    };
  }
  return { sure: full, steps };
}
const longHaulHalf = (b: 0 | 1 | 2) => (b === 2 ? 240 : null);
const rerouteHalf = (f: Facts) => (b: 0 | 1 | 2) => (f.get("flight.offered") === true ? [120, 180, 240][b]! : null);

const flight = {
  types: ["flight" as const],
  datedBy: "flight.day" as const,
  scope,
  payWithin: { days: 30, calendar: "calendar" as const },
  slot: "disruption",
};
const old = { from: "2005-02-17", to: REFORM };
const reform = { from: REFORM, to: null };
const LATE = { en: "Compensation for a long delay", hi: "लंबी देरी का मुआवज़ा" };
const CANCELLED = { en: "Compensation for a cancellation", hi: "रद्द उड़ान का मुआवज़ा" };
const PAY = { en: "Pay the fixed compensation in money.", hi: "तय मुआवज़ा पैसे में दें।" };
const nineMonths = {
  en: "From this date you must ask within nine months of the flight.",
  hi: "इस तारीख़ से उड़ान के नौ महीने के भीतर माँगना होगा।",
};
const national = {
  en: "This is an EU directive. Your country's own law puts it into effect and may give you more.",
  hi: "यह EU निर्देश है। आपके देश का क़ानून इसे लागू करता है और आपको अधिक भी दे सकता है।",
};

export const europe: Rule[] = [
  {
    ...flight,
    id: "eu.261.delay.2004",
    family: "eu.261.delay",
    title: LATE,
    inForce: old,
    source: src(
      "Court of Justice, C-402/07 Sturgeon, on Regulation 261/2004 Article 7",
      "they reach their final destination three hours or more after the arrival time originally scheduled by the air carrier.",
      "cjeu-sturgeon.txt",
      "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:62007CJ0402",
    ),
    when: all(is("flight.problem", "late"), atLeast("flight.delay", 180), is("flight.extraordinary", false)),
    amount: (f) => band(f, longHaulHalf),
    remedy: PAY,
  },
  {
    ...flight,
    id: "eu.261.delay.2027",
    family: "eu.261.delay",
    title: LATE,
    inForce: reform,
    source: src(
      "Regulation (EU) 2026/2202, new Article 6(4)",
      "when they reach their final destination with a delay at arrival exceeding three hours.",
      "ec261-2027.txt",
      NEW,
    ),
    when: all(is("flight.problem", "late"), moreThan("flight.delay", 180), is("flight.extraordinary", false)),
    amount: (f) => band(f, longHaulHalf),
    remedy: PAY,
    notes: [nineMonths],
  },
  {
    ...flight,
    id: "eu.261.cancelled.2004",
    family: "eu.261.cancelled",
    title: CANCELLED,
    inForce: old,
    source: src(
      "Regulation (EC) 261/2004, Article 5(1)(c)",
      "have the right to compensation by the operating air carrier in accordance with Article 7, unless:",
      "ec261-2004.txt",
    ),
    when: all(
      is("flight.problem", "cancelled"),
      daysWithin("flight.toldOn", "flight.day", 13),
      any(
        is("flight.offered", false),
        all(
          daysWithin("flight.toldOn", "flight.day", 6),
          any(atLeast("flight.delay", 120), moreThan("flight.earlier", 60)),
        ),
        all(
          daysOver("flight.toldOn", "flight.day", 6),
          any(atLeast("flight.delay", 240), moreThan("flight.earlier", 120)),
        ),
      ),
      is("flight.extraordinary", false),
    ),
    amount: (f) => band(f, rerouteHalf(f)),
    remedy: PAY,
  },
  {
    ...flight,
    id: "eu.261.cancelled.2027",
    family: "eu.261.cancelled",
    title: CANCELLED,
    inForce: reform,
    source: src(
      "Regulation (EU) 2026/2202, new Article 5(4)",
      "Passengers shall have the right to receive, upon request, compensation from the operating air carrier of the cancelled flight in accordance with Article 7.",
      "ec261-2027.txt",
      NEW,
    ),
    when: all(
      is("flight.problem", "cancelled"),
      daysWithin("flight.toldOn", "flight.day", 13),
      any(is("flight.offered", false), atLeast("flight.delay", 120), moreThan("flight.earlier", 60)),
      is("flight.extraordinary", false),
    ),
    amount: (f) => band(f, (b) => (b === 2 && f.get("flight.offered") === true ? 240 : null)),
    remedy: PAY,
    notes: [nineMonths],
  },
  {
    ...flight,
    id: "eu.261.denied",
    family: "eu.261.denied",
    title: { en: "Refused boarding against your will", hi: "मर्ज़ी के ख़िलाफ़ चढ़ने नहीं दिया" },
    inForce: old,
    source: src(
      "Regulation (EC) 261/2004, Article 4(3)",
      "If boarding is denied to passengers against their will, the operating air carrier shall immediately compensate them in accordance with Article 7",
      "ec261-2004.txt",
    ),
    when: is("flight.problem", "denied"),
    amount: (f) => band(f, rerouteHalf(f)),
    remedy: PAY,
    notes: [
      {
        en: "It does not apply if you gave up your seat by choice, or lacked the right papers.",
        hi: "अगर आपने अपनी मर्ज़ी से सीट छोड़ी या काग़ज़ पूरे नहीं थे तो लागू नहीं।",
      },
    ],
  },
  {
    ...flight,
    id: "eu.261.refund",
    family: "eu.261.refund",
    title: { en: "Ticket refund after a cancellation", hi: "रद्द उड़ान का रिफ़ंड" },
    inForce: { from: "2005-02-17", to: null },
    source: src(
      "Regulation (EC) 261/2004, Article 8(1)(a)",
      "reimbursement within seven days, by the means provided for in Article 7(3), of the full cost of the ticket at the price at which it was bought",
      "ec261-2004.txt",
    ),
    when: all(is("flight.problem", "cancelled"), is("flight.travelled", false), is("flight.refunded", false)),
    amount: (f) => ({
      sure: f.money("flight.price"),
      steps: [{ text: { en: "Full ticket price", hi: "टिकट की पूरी क़ीमत" }, amount: f.money("flight.price") }],
    }),
    remedy: { en: "Refund the ticket in money, not vouchers.", hi: "वाउचर नहीं, पैसे में रिफ़ंड दें।" },
    payWithin: { days: 7, calendar: "calendar" },
    slot: "fare",
  },
  {
    id: "eu.goods.returned",
    family: "eu.goods.returned",
    types: ["refund"],
    title: { en: "Online order returned within 14 days", hi: "14 दिन में लौटाया ऑनलाइन ऑर्डर" },
    inForce: { from: "2014-06-13", to: null },
    datedBy: "shop.receivedOn",
    source: src(
      "Directive 2011/83/EU, Articles 9 and 13",
      "The trader shall reimburse all payments received from the consumer, including, if applicable, the costs of delivery without undue delay and in any event not later than 14 days",
      "eu-consumer-rights.txt",
      "https://eur-lex.europa.eu/eli/dir/2011/83/oj",
    ),
    scope: is("place", "EU"),
    when: all(
      is("shop.problem", "returned"),
      is("shop.online", true),
      daysWithin("shop.receivedOn", "shop.cancelledOn", 14),
      is("shop.sentBack", true),
      is("shop.refunded", false),
    ),
    amount: (f) => ({
      sure: f.money("shop.price"),
      steps: [
        {
          text: { en: "What you paid, with standard delivery", hi: "आपका भुगतान, सामान्य डिलीवरी सहित" },
          amount: f.money("shop.price"),
        },
      ],
    }),
    remedy: { en: "Refund the order and standard delivery.", hi: "ऑर्डर और सामान्य डिलीवरी का रिफ़ंड दें।" },
    payWithin: { days: 14, calendar: "calendar" },
    slot: "goods",
    notes: [
      national,
      {
        en: "Some goods are excluded, such as made-to-order items and opened hygiene products.",
        hi: "कुछ सामान इसमें नहीं आते, जैसे ऑर्डर पर बना सामान।",
      },
    ],
  },
  {
    id: "eu.goods.undelivered",
    family: "eu.goods.undelivered",
    types: ["refund"],
    title: { en: "Order never delivered", hi: "ऑर्डर कभी नहीं आया" },
    inForce: { from: "2014-06-13", to: null },
    datedBy: "shop.boughtOn",
    source: src(
      "Directive 2011/83/EU, Article 18",
      "Upon termination of the contract, the trader shall, without undue delay, reimburse all sums paid under the contract.",
      "eu-consumer-rights.txt",
      "https://eur-lex.europa.eu/eli/dir/2011/83/oj",
    ),
    scope: is("place", "EU"),
    when: all(
      is("shop.problem", "undelivered"),
      daysOver("shop.dueBy", "today", 0),
      is("shop.extraTime", true),
      is("shop.refunded", false),
    ),
    amount: (f) => ({
      sure: f.money("shop.price"),
      steps: [{ text: { en: "Everything you paid", hi: "आपका पूरा भुगतान" }, amount: f.money("shop.price") }],
    }),
    remedy: { en: "Refund everything paid.", hi: "पूरा भुगतान लौटाएँ।" },
    payWithin: { days: 14, calendar: "calendar" },
    slot: "goods",
    notes: [
      national,
      {
        en: "You normally have to give them one extra, reasonable deadline first.",
        hi: "आमतौर पर पहले एक और उचित समय देना होता है।",
      },
    ],
  },
  {
    id: "eu.goods.faulty",
    family: "eu.goods.faulty",
    types: ["product"],
    title: { en: "Two-year guarantee on goods", hi: "सामान पर दो साल की गारंटी" },
    inForce: { from: "2022-01-01", to: null },
    datedBy: "shop.boughtOn",
    source: src(
      "Directive (EU) 2019/771, Articles 10 and 13",
      "the consumer shall be entitled to have the goods brought into conformity or to receive a proportionate reduction in the price, or to terminate the contract",
      "eu-sale-of-goods.txt",
      "https://eur-lex.europa.eu/eli/dir/2019/771/oj",
    ),
    scope: is("place", "EU"),
    when: all(
      is("product.faulty", true),
      is("product.misused", false),
      is("product.fixed", false),
      daysWithin("shop.receivedOn", "product.faultOn", 730),
    ),
    remedy: {
      en: "Repair or replace it free. If that fails, a price cut or refund.",
      hi: "मुफ़्त मरम्मत या बदलाव। न हो तो क़ीमत में कमी या रिफ़ंड।",
    },
    payWithin: { days: 30, calendar: "calendar" },
    slot: "goods",
    notes: [
      national,
      {
        en: "In the first year the seller must prove the fault was not there at delivery.",
        hi: "पहले साल विक्रेता को साबित करना होता है कि ख़राबी पहले से नहीं थी।",
      },
    ],
  },
  {
    id: "eu.late-payment",
    family: "eu.late-payment",
    types: ["invoice"],
    title: { en: "Fixed sum for a late business payment", hi: "देर से भुगतान पर तय राशि" },
    inForce: { from: "2013-03-16", to: null },
    datedBy: "promise.dueOn",
    source: src(
      "Directive 2011/7/EU, Article 6",
      "the creditor is entitled to obtain from the debtor, as a minimum, a fixed sum of EUR 40.",
      "eu-late-payment.txt",
      "https://eur-lex.europa.eu/eli/dir/2011/7/oj",
    ),
    scope: is("place", "EU"),
    when: all(
      is("invoice.business", true),
      is("invoice.workDone", true),
      is("promise.paid", false),
      daysOver("promise.dueOn", "today", 0),
    ),
    amount: () => ({
      sure: times(eur(1), 40),
      steps: [{ text: { en: "Fixed recovery sum", hi: "तय वसूली राशि" }, amount: eur(40) }],
    }),
    remedy: { en: "Add €40, plus statutory interest at your country's rate.", hi: "€40 और आपके देश की दर से ब्याज जोड़ें।" },
    payWithin: { days: 14, calendar: "calendar" },
    slot: "late-fee",
    notes: [national],
  },
];
