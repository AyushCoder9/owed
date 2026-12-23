import {
  add,
  airportIn,
  all,
  any,
  daysOver,
  daysWithin,
  type FactKey,
  formatMoney,
  inr,
  is,
  minOf,
  money,
  not,
  oneOf,
  type Rule,
  type Source,
  times,
} from "@owed/core";

const CHECKED = "2026-12-23";
const returned = { when: "payment.returned", on: "payment.returnedOn" } as const;

const tatSource = (quote: string): Source => ({
  publisher: "Reserve Bank of India",
  reference: "RBI/2019-20/67, 20 September 2019",
  url: "https://www.rbi.org.in/commonman/English/scripts/Notification.aspx?Id=3074",
  quote,
  checkedOn: CHECKED,
  copy: "rbi-tat-2019.txt",
});

/** One rule per row of the RBI table: the kind of payment, the free days and the row's own words. */
const failedPayment = (id: string, kinds: string[], freeDays: 1 | 5, quote: string): Rule => ({
  id: `in.rbi.failed.${id}`,
  family: `in.rbi.failed.${id}`,
  types: ["payment"],
  title: { en: "Failed payment not reversed in time", hi: "विफल भुगतान समय पर वापस नहीं हुआ" },
  inForce: { from: "2019-10-15", to: null },
  datedBy: "payment.debitedOn",
  source: tatSource(quote),
  scope: is("place", "IN"),
  when: all(
    oneOf("payment.kind", ...kinds),
    is("payment.arrived", false),
    daysOver("payment.debitedOn", returned, freeDays),
  ),
  amount: (f) => {
    const late = f.days("payment.debitedOn", returned) - freeDays;
    const daily = times(inr(100), late);
    const back = f.get("payment.returned") === true;
    const steps = [
      {
        text: {
          en: `${late} ${late === 1 ? "day" : "days"} past the ${freeDays}-day limit, at ₹100 a day`,
          hi: `${freeDays} दिन की सीमा के बाद ${late} दिन, ₹100 प्रतिदिन`,
        },
        amount: daily,
      },
    ];
    if (back) return { sure: daily, steps };
    const taken = f.money("payment.amount");
    return {
      sure: add(taken, daily),
      steps: [
        { text: { en: "Your money, still not returned", hi: "आपका पैसा, जो वापस नहीं आया" }, amount: taken },
        ...steps,
      ],
    };
  },
  remedy: { en: "Return the money and pay ₹100 for each late day.", hi: "पैसा लौटाएँ और हर देर वाले दिन के ₹100 दें।" },
  payWithin: { days: 30, calendar: "calendar" },
  slot: "payment",
  notes: [
    {
      en: "The bank must pay this without waiting for you to complain.",
      hi: "बैंक को यह आपकी शिकायत का इंतज़ार किए बिना देना होता है।",
    },
    ...(id === "atm" || id.startsWith("card")
      ? []
      : [
          {
            en: "If the money did reach the other person, only late, RBI says the daily payment goes to them.",
            hi: "अगर पैसा सामने वाले को देर से मिला, तो RBI के अनुसार प्रतिदिन की राशि उन्हें मिलती है।",
          },
        ]),
  ],
});

const indiaFlight = any(airportIn("flight.from", "India", ["IN"]), airportIn("flight.to", "India", ["IN"]));
const dgca4 = (quote: string): Source => ({
  publisher: "Directorate General of Civil Aviation, India",
  reference: "CAR Section 3, Series M, Part IV, Revision 4",
  url: "https://www.dgca.gov.in/digigov-portal/Upload?flag=iframeAttachView&attachId=we1PSlOuQhYdHcwKKrm7ew%3D%3D",
  quote,
  checkedOn: CHECKED,
  copy: "dgca-part4-2023.txt",
});
const dgcaBase = {
  inForce: { from: "2023-02-15", to: null },
  datedBy: "flight.day" as FactKey,
  scope: indiaFlight,
  types: ["flight" as const],
};
const foreignCarrier = {
  en: "A foreign airline may follow its home country's rules instead.",
  hi: "विदेशी एयरलाइन अपने देश के नियम लागू कर सकती है।",
};

const refund = (id: string, agent: boolean, quote: string, payWithin: Rule["payWithin"]): Rule => ({
  id: `in.dgca.refund.${id}`,
  family: `in.dgca.refund.${id}`,
  types: ["flight"],
  title: { en: "Ticket refund after a cancellation", hi: "रद्द उड़ान का रिफ़ंड" },
  inForce: { from: "2026-03-26", to: null },
  datedBy: "flight.cancelledOn",
  source: {
    publisher: "Directorate General of Civil Aviation, India",
    reference: "CAR Section 3, Series M, Part II, Revision 3",
    url: "https://avantiscdnprodstorage.blob.core.windows.net/legalupdatedocs/53146/DGCA-issued-the-Civil-Aviation-Requirements-Section-3-Air-Transport-Series-M-Part-II-related-to-the-Refund-of-Airline-Tickets-to-Passengers-of-Public-Transport-Undertakings-Ferbruary272026.pdf",
    quote,
    checkedOn: CHECKED,
    copy: "dgca-part2-2026.txt",
  },
  scope: indiaFlight,
  when: all(
    is("flight.problem", "cancelled"),
    agent ? is("flight.paidBy", "agent") : not(is("flight.paidBy", "agent")),
    is("flight.travelled", false),
    is("flight.refunded", false),
  ),
  amount: (f) => ({
    sure: f.money("flight.price"),
    steps: [{ text: { en: "Full ticket price", hi: "टिकट की पूरी क़ीमत" }, amount: f.money("flight.price") }],
  }),
  remedy: { en: "Refund the ticket in money, not credit.", hi: "क्रेडिट नहीं, पैसे में रिफ़ंड दें।" },
  payWithin,
  slot: "fare",
  notes: [foreignCarrier],
});

const ecommerce = (quote: string): Source => ({
  publisher: "Department of Consumer Affairs, India",
  reference: "Consumer Protection (E-Commerce) Rules, 2020, G.S.R. 462(E)",
  url: "https://kanooniyat.com/wp-content/uploads/2020/07/ECommerce-Rule.pdf",
  quote,
  checkedOn: CHECKED,
  copy: "in-ecommerce-2020.txt",
});
const ecomBase = {
  inForce: { from: "2020-07-23", to: null },
  payWithin: { days: 30, calendar: "calendar" as const },
};
const REFUSE =
  "services are defective, deficient or spurious, or if the goods or services are not of the characteristics or features as advertised or as agreed to";

export const india: Rule[] = [
  failedPayment("upi-person", ["upi-person", "imps"], 1, "₹100/- per day if delay is beyond T + 1 day."),
  failedPayment("upi-merchant", ["upi-merchant"], 5, "₹100/- per day if delay is beyond T + 5 days."),
  failedPayment("atm", ["atm"], 5, "₹ 100/- per day of delay beyond T + 5 days, to the credit of the account holder."),
  failedPayment("card", ["card-shop", "card-online"], 5, "₹ 100/- per day of delay beyond T + 5 days."),
  failedPayment("wallet", ["wallet"], 1, "₹100/- per day if delay is beyond T + 1 day."),

  {
    id: "in.rbi.fraud.2017",
    family: "in.rbi.fraud",
    types: ["charge"],
    title: { en: "Payment you did not make", hi: "भुगतान जो आपने नहीं किया" },
    inForce: { from: "2017-07-06", to: "2027-01-01" },
    datedBy: "charge.day",
    source: {
      publisher: "Reserve Bank of India",
      reference: "DBR.No.Leg.BC.78/09.07.005/2017-18, paragraphs 6 to 9",
      url: "https://www.rbi.org.in/commonman/english/scripts/Notification.aspx?Id=2336",
      quote:
        "the customer notifies the bank within three working days of receiving the communication from the bank regarding the unauthorised transaction.",
      checkedOn: CHECKED,
      copy: "rbi-liability-2017.txt",
    },
    scope: is("place", "IN"),
    when: all(
      is("charge.kind", "fraud"),
      is("charge.shared", false),
      daysWithin("charge.alertOn", "charge.reportedOn", 7, "in-bank"),
    ),
    amount: (f) => {
      const taken = f.money("charge.amount");
      const days = f.days("charge.alertOn", "charge.reportedOn", "in-bank");
      if (days <= 3)
        return {
          sure: taken,
          steps: [
            {
              text: {
                en: `Reported in ${days} working days, so you bear nothing`,
                hi: `${days} कार्य दिवस में बताया, इसलिए आप पर कुछ नहीं`,
              },
              amount: taken,
            },
          ],
        };
      const caps: Record<string, number> = { basic: 5000, savings: 10000, "card-small": 10000, "card-large": 25000 };
      const yours = minOf(taken, inr(caps[f.text("charge.account")] ?? 25000));
      return {
        sure: money(taken.minor - yours.minor, "INR"),
        steps: [
          { text: { en: "Amount taken", hi: "कटी राशि" }, amount: taken },
          {
            text: {
              en: `Reported in ${days} working days, so you may bear up to ${formatMoney(yours)}`,
              hi: `${days} कार्य दिवस में बताया, इसलिए आप पर अधिकतम ${formatMoney(yours)}`,
            },
            amount: money(-yours.minor, "INR"),
          },
        ],
      };
    },
    remedy: { en: "Reverse the payment.", hi: "भुगतान वापस करें।" },
    payWithin: { days: 10, calendar: "in-bank" },
    slot: "charge",
    notes: [
      {
        en: "Local bank holidays give you extra days. We only count Sundays and the second and fourth Saturdays.",
        hi: "स्थानीय बैंक अवकाश आपको और दिन देते हैं। हम केवल रविवार और दूसरा-चौथा शनिवार गिनते हैं।",
      },
      {
        en: "After seven working days, your bank's own policy decides.",
        hi: "सात कार्य दिवस के बाद बैंक की अपनी नीति तय करती है।",
      },
    ],
  },
  {
    id: "in.rbi.fraud.2027",
    family: "in.rbi.fraud",
    types: ["charge"],
    title: { en: "Payment you did not make", hi: "भुगतान जो आपने नहीं किया" },
    inForce: { from: "2027-01-01", to: null },
    datedBy: "charge.day",
    source: {
      publisher: "Reserve Bank of India",
      reference: "RBI/2026-27/167, paragraph 76M",
      url: "https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=13543",
      quote:
        "the customer reports the unauthorised fraudulent EBT to the bank within five calendar days from the date of its occurrence.",
      checkedOn: CHECKED,
      copy: "rbi-liability-2027.txt",
    },
    scope: is("place", "IN"),
    when: all(is("charge.kind", "fraud"), is("charge.shared", false), daysWithin("charge.day", "charge.reportedOn", 5)),
    amount: (f) => ({
      sure: f.money("charge.amount"),
      steps: [
        {
          text: { en: "Reported within five days, so you bear nothing", hi: "पाँच दिन में बताया, इसलिए आप पर कुछ नहीं" },
          amount: f.money("charge.amount"),
        },
      ],
    }),
    remedy: { en: "Reverse the payment.", hi: "भुगतान वापस करें।" },
    payWithin: { days: 45, calendar: "calendar" },
    slot: "charge",
    notes: [
      {
        en: "This text covers commercial banks. Other kinds of bank have their own version.",
        hi: "यह नियम वाणिज्यिक बैंकों के लिए है। अन्य बैंकों का अपना संस्करण है।",
      },
      { en: "Report it on 1930 or the cyber crime portal too.", hi: "1930 या साइबर क्राइम पोर्टल पर भी शिकायत करें।" },
    ],
  },

  {
    ...dgcaBase,
    id: "in.dgca.cancelled",
    family: "in.dgca.cancelled",
    title: { en: "Compensation for a late-notice cancellation", hi: "देर से बताई गई रद्द उड़ान का मुआवज़ा" },
    source: dgca4(
      "INR 10,000 or booked one-way basic fare plus airline fuel charge, whichever is less for flights having a block time of more than 02 hours.",
    ),
    when: all(
      is("flight.problem", "cancelled"),
      is("flight.toldLate", true),
      is("flight.offered", false),
      is("flight.extraordinary", false),
    ),
    amount: (f) => {
      const block = f.number("flight.blockTime");
      const cap = inr(block <= 60 ? 5000 : block <= 120 ? 7500 : 10000);
      const fare = f.money("flight.baseFare");
      return {
        sure: minOf(cap, fare),
        steps: [
          {
            text: {
              en: `The lower of ${formatMoney(cap)} and your basic fare plus fuel charge`,
              hi: `${formatMoney(cap)} और मूल किराया व ईंधन शुल्क में से कम`,
            },
            amount: minOf(cap, fare),
          },
        ],
      };
    },
    remedy: { en: "Pay compensation on top of the refund.", hi: "रिफ़ंड के साथ मुआवज़ा दें।" },
    payWithin: { days: 30, calendar: "calendar" },
    slot: "disruption",
    notes: [
      foreignCarrier,
      { en: "The airline must have had your phone number or email.", hi: "एयरलाइन के पास आपका फ़ोन या ईमेल होना चाहिए।" },
    ],
  },
  {
    ...dgcaBase,
    id: "in.dgca.denied",
    family: "in.dgca.denied",
    title: { en: "Refused boarding on a full flight", hi: "भरी उड़ान में चढ़ने नहीं दिया" },
    source: dgca4(
      "An amount equal to 200% of booked one-way basic fare plus airline fuel charge, subject to maximum of INR 10,000",
    ),
    when: all(is("flight.problem", "denied"), oneOf("flight.altGap", "day", "later", "none")),
    amount: (f) => {
      const [percent, cap] = f.text("flight.altGap") === "day" ? ([2, 10000] as const) : ([4, 20000] as const);
      const sum = minOf(times(f.money("flight.baseFare"), percent), inr(cap));
      return {
        sure: sum,
        steps: [
          {
            text: {
              en: `${percent * 100}% of basic fare plus fuel charge, up to ${formatMoney(inr(cap))}`,
              hi: `मूल किराया व ईंधन शुल्क का ${percent * 100}%, अधिकतम ${formatMoney(inr(cap))}`,
            },
            amount: sum,
          },
        ],
      };
    },
    remedy: { en: "Pay compensation for refused boarding.", hi: "चढ़ने न देने का मुआवज़ा दें।" },
    payWithin: { days: 30, calendar: "calendar" },
    slot: "disruption",
    notes: [foreignCarrier],
  },
  refund(
    "direct",
    false,
    "refund shall be made by the airlines within seven days of the cancellation to the account of credit card holder.",
    { days: 7, calendar: "calendar" },
  ),
  refund("agent", true, "The airlines shall ensure that the refund process is completed within 14 working days.", {
    days: 14,
    calendar: "weekdays",
  }),

  {
    ...ecomBase,
    id: "in.ecom.order",
    family: "in.ecom.order",
    types: ["order"],
    title: { en: "Items missing, wrong or damaged", hi: "सामान गायब, ग़लत या ख़राब" },
    datedBy: "order.day",
    source: ecommerce(REFUSE),
    scope: is("place", "IN"),
    when: all(oneOf("order.problem", "missing", "wrong", "bad"), is("order.refunded", false)),
    amount: (f) => ({
      sure: f.money("order.value"),
      steps: [
        { text: { en: "Price of the items affected", hi: "प्रभावित सामान की क़ीमत" }, amount: f.money("order.value") },
      ],
    }),
    remedy: { en: "Refund the items that were not as ordered.", hi: "जो सामान ऑर्डर के अनुसार नहीं था, उसका रिफ़ंड दें।" },
    slot: "goods",
    notes: [
      {
        en: "The duty sits with the seller. The app must acknowledge a complaint within 48 hours and settle it within a month.",
        hi: "ज़िम्मेदारी विक्रेता की है। ऐप को 48 घंटे में शिकायत स्वीकारनी और एक महीने में निपटानी होती है।",
      },
    ],
  },
  {
    ...ecomBase,
    id: "in.ecom.late",
    family: "in.ecom.late",
    types: ["refund"],
    title: { en: "Order never delivered", hi: "ऑर्डर कभी नहीं आया" },
    datedBy: "shop.boughtOn",
    source: ecommerce("or if such goods or services are delivered late from the stated delivery schedule"),
    scope: is("place", "IN"),
    when: all(
      is("shop.problem", "undelivered"),
      is("shop.online", true),
      is("shop.refunded", false),
      daysOver("shop.dueBy", "today", 0),
    ),
    amount: (f) => ({
      sure: f.money("shop.price"),
      steps: [{ text: { en: "What you paid", hi: "आपका भुगतान" }, amount: f.money("shop.price") }],
    }),
    remedy: { en: "Refund the order.", hi: "ऑर्डर का रिफ़ंड दें।" },
    slot: "goods",
  },
  {
    ...ecomBase,
    id: "in.ecom.agreed",
    family: "in.ecom.agreed",
    types: ["refund"],
    title: { en: "Agreed refund not paid", hi: "माना हुआ रिफ़ंड नहीं मिला" },
    datedBy: "shop.boughtOn",
    source: ecommerce(
      "Every e-commerce entity shall effect all payments towards accepted refund requests of the consumers",
    ),
    scope: is("place", "IN"),
    when: all(is("shop.problem", "agreed"), is("shop.online", true), is("shop.refunded", false)),
    amount: (f) => ({
      sure: f.money("shop.price"),
      steps: [{ text: { en: "Refund they agreed", hi: "माना हुआ रिफ़ंड" }, amount: f.money("shop.price") }],
    }),
    remedy: { en: "Pay the refund already agreed.", hi: "माना हुआ रिफ़ंड दें।" },
    slot: "goods",
    notes: [
      { en: "The rule says “a reasonable period”, not a number of days.", hi: "नियम में दिन नहीं, “उचित समय” लिखा है।" },
    ],
  },
  {
    ...ecomBase,
    id: "in.ecom.faulty",
    family: "in.ecom.faulty",
    types: ["product"],
    title: { en: "Faulty product bought online", hi: "ऑनलाइन ख़रीदा ख़राब उत्पाद" },
    datedBy: "shop.boughtOn",
    source: ecommerce(REFUSE),
    scope: is("place", "IN"),
    when: all(
      is("shop.online", true),
      is("product.faulty", true),
      is("product.misused", false),
      is("product.fixed", false),
      daysWithin("shop.receivedOn", "product.faultOn", 30),
    ),
    amount: (f) => ({
      sure: f.money("shop.price"),
      steps: [{ text: { en: "What you paid", hi: "आपका भुगतान" }, amount: f.money("shop.price") }],
    }),
    remedy: { en: "Take the product back and refund it.", hi: "उत्पाद वापस लें और रिफ़ंड दें।" },
    slot: "goods",
    notes: [
      {
        en: "The rule sets no time limit. We only say yes for faults in the first 30 days. After that, check the maker's warranty.",
        hi: "नियम में समय सीमा नहीं है। हम केवल पहले 30 दिन की ख़राबी पर हाँ कहते हैं। उसके बाद वारंटी देखें।",
      },
    ],
  },
];
