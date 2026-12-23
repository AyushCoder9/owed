import type { Money } from "./money";

export type Lang = "en" | "hi";
export type Text = Record<Lang, string>;
export type Airport = { code: string; city: string; country: string; lat: number; lon: number };
export type Value = string | number | boolean | Money | Airport;

export type CaseType = "flight" | "payment" | "charge" | "refund" | "order" | "product" | "deposit" | "invoice";
export const CASE_TYPES: Record<CaseType, Text> = {
  flight: { en: "Flight late or cancelled", hi: "उड़ान देर से या रद्द" },
  payment: { en: "Failed bank or UPI payment", hi: "बैंक या UPI भुगतान विफल" },
  charge: { en: "Charge you did not approve", hi: "बिना मंज़ूरी का चार्ज" },
  refund: { en: "Refund that never arrived", hi: "रिफ़ंड जो नहीं आया" },
  order: { en: "Missing or wrong items", hi: "सामान गायब या ग़लत" },
  product: { en: "Faulty product", hi: "ख़राब उत्पाद" },
  deposit: { en: "Deposit not returned", hi: "जमा राशि वापस नहीं मिली" },
  invoice: { en: "Unpaid invoice", hi: "बकाया इनवॉइस" },
};

/** Where a fact came from. A fact with neither a span nor "user" cannot be saved. */
export type Span = { docId: string; start: number; end: number; quote: string };
export type Fact = { value: Value | null; by: "document" | "user"; span?: Span; confirmed: boolean; at: string };

type Base = { label: Text; ask: Text; help?: Text };
export type FactDef = Base &
  (
    | { kind: "day" | "money" | "bool" | "text" | "airport" | "minutes" }
    | { kind: "choice"; options: Record<string, Text> }
  );

const yesNo = (en: string, hi: string, askEn: string, askHi: string, help?: Text): FactDef => ({
  kind: "bool",
  label: { en, hi },
  ask: { en: askEn, hi: askHi },
  help,
});
const of =
  (kind: "day" | "money" | "text" | "airport" | "minutes") =>
  (en: string, hi: string, askEn: string, askHi: string, help?: Text): FactDef => ({
    kind,
    label: { en, hi },
    ask: { en: askEn, hi: askHi },
    help,
  });
const day = of("day"),
  cash = of("money"),
  text = of("text"),
  airport = of("airport"),
  minutes = of("minutes");

export const FACTS = {
  place: {
    kind: "choice",
    label: { en: "Country", hi: "देश" },
    ask: { en: "Where did you buy it, or where is the account?", hi: "आपने कहाँ ख़रीदा, या खाता कहाँ है?" },
    options: {
      IN: { en: "India", hi: "भारत" },
      EU: { en: "European Union", hi: "यूरोपीय संघ" },
      US: { en: "United States", hi: "अमेरिका" },
      other: { en: "Somewhere else", hi: "कहीं और" },
    },
  },
  company: text("Company", "कंपनी", "Which company is this about?", "यह किस कंपनी के बारे में है?"),

  "flight.problem": {
    kind: "choice",
    label: { en: "What happened", hi: "क्या हुआ" },
    ask: { en: "What happened to your flight?", hi: "आपकी उड़ान के साथ क्या हुआ?" },
    options: {
      late: { en: "It arrived late", hi: "देर से पहुँची" },
      cancelled: { en: "It was cancelled", hi: "रद्द हुई" },
      denied: { en: "I was refused boarding", hi: "मुझे चढ़ने नहीं दिया" },
    },
  },
  "flight.number": text("Flight number", "उड़ान संख्या", "What was the flight number?", "उड़ान संख्या क्या थी?"),
  "flight.day": day("Flight date", "उड़ान की तारीख़", "What day was the flight?", "उड़ान किस दिन थी?"),
  "flight.from": airport("From", "कहाँ से", "Where did you leave from?", "आप कहाँ से चले?"),
  "flight.to": airport("To", "कहाँ तक", "Where was your final stop?", "आपका अंतिम पड़ाव कहाँ था?"),
  "flight.delay": minutes(
    "Late on arrival",
    "पहुँचने में देरी",
    "How late did you reach your final stop?",
    "आप कितनी देर से पहुँचे?",
    {
      en: "Count from the planned arrival to when the doors opened.",
      hi: "तय समय से दरवाज़ा खुलने तक गिनें।",
    },
  ),
  "flight.euCarrier": yesNo(
    "Airline is based in the EU",
    "एयरलाइन EU की है",
    "Is the airline based in the EU, Iceland, Norway or Switzerland?",
    "क्या एयरलाइन EU, आइसलैंड, नॉर्वे या स्विट्ज़रलैंड की है?",
  ),
  "flight.extraordinary": yesNo(
    "Outside the airline's control",
    "एयरलाइन के नियंत्रण से बाहर",
    "Did the airline prove the cause was outside its control, such as a storm or closed airspace?",
    "क्या एयरलाइन ने साबित किया कि कारण उसके बस के बाहर था, जैसे तूफ़ान?",
    {
      en: "An ordinary technical fault does not count. If they gave no reason, answer no.",
      hi: "आम तकनीकी ख़राबी नहीं गिनी जाती। कारण नहीं बताया तो 'नहीं' चुनें।",
    },
  ),
  "flight.toldOn": day(
    "Told about it on",
    "कब बताया गया",
    "What day did the airline tell you?",
    "एयरलाइन ने किस दिन बताया?",
  ),
  "flight.toldLate": yesNo(
    "Told less than 24 hours before",
    "24 घंटे से कम पहले बताया",
    "Did they tell you less than 24 hours before departure?",
    "क्या उन्होंने उड़ान से 24 घंटे से कम पहले बताया?",
  ),
  "flight.offered": yesNo(
    "Offered another flight",
    "दूसरी उड़ान दी गई",
    "Did the airline offer you another flight?",
    "क्या एयरलाइन ने दूसरी उड़ान दी?",
  ),
  "flight.earlier": minutes(
    "Left earlier than planned by",
    "कितना पहले निकली",
    "How much earlier than planned did the new flight leave? Use 0 if it left later.",
    "नई उड़ान तय समय से कितना पहले निकली? बाद में निकली तो 0 लिखें।",
  ),
  "flight.altGap": {
    kind: "choice",
    label: { en: "Next flight they gave you", hi: "अगली उड़ान" },
    ask: { en: "When did the replacement flight leave?", hi: "बदले की उड़ान कब निकली?" },
    options: {
      hour: { en: "Within 1 hour of the original", hi: "1 घंटे के भीतर" },
      day: { en: "Within 24 hours", hi: "24 घंटे के भीतर" },
      later: { en: "More than 24 hours later", hi: "24 घंटे के बाद" },
      none: { en: "I did not take one", hi: "मैंने नहीं ली" },
    },
  },
  "flight.travelled": yesNo(
    "You travelled",
    "आपने यात्रा की",
    "Did you still travel, or accept a voucher?",
    "क्या आपने फिर भी यात्रा की, या वाउचर लिया?",
  ),
  "flight.price": cash(
    "Ticket price",
    "टिकट की क़ीमत",
    "What did the ticket cost, with taxes?",
    "कर सहित टिकट कितने का था?",
  ),
  "flight.baseFare": cash(
    "Basic fare plus fuel charge",
    "मूल किराया और ईंधन शुल्क",
    "What was the one-way basic fare plus fuel charge?",
    "एक तरफ़ का मूल किराया और ईंधन शुल्क कितना था?",
    {
      en: "It is on the fare breakdown in your ticket email.",
      hi: "यह टिकट ईमेल के किराया विवरण में है।",
    },
  ),
  "flight.blockTime": minutes(
    "Planned flight time",
    "तय उड़ान समय",
    "How long was the flight meant to take?",
    "उड़ान कितनी लंबी होनी थी?",
  ),
  "flight.paidBy": {
    kind: "choice",
    label: { en: "How you booked", hi: "बुकिंग कैसे की" },
    ask: { en: "How did you book?", hi: "आपने बुकिंग कैसे की?" },
    options: {
      card: { en: "Airline, by credit card", hi: "एयरलाइन से, क्रेडिट कार्ड" },
      agent: { en: "Travel site or agent", hi: "ट्रैवल साइट या एजेंट" },
      other: { en: "Airline, another way", hi: "एयरलाइन से, किसी और तरह" },
    },
  },
  "flight.cancelledOn": day(
    "Cancelled on",
    "रद्द करने की तारीख़",
    "What day was it cancelled, or when did you ask for the refund?",
    "किस दिन रद्द हुई, या आपने रिफ़ंड कब माँगा?",
  ),
  "flight.refunded": yesNo(
    "Refund arrived",
    "रिफ़ंड आया",
    "Has the ticket money come back?",
    "क्या टिकट का पैसा वापस आया?",
  ),

  "payment.kind": {
    kind: "choice",
    label: { en: "Kind of payment", hi: "भुगतान का प्रकार" },
    ask: { en: "What kind of payment was it?", hi: "यह किस तरह का भुगतान था?" },
    options: {
      "upi-person": { en: "UPI to a person", hi: "किसी व्यक्ति को UPI" },
      "upi-merchant": { en: "UPI to a shop or app", hi: "दुकान या ऐप को UPI" },
      imps: { en: "IMPS transfer", hi: "IMPS" },
      atm: { en: "ATM withdrawal", hi: "ATM निकासी" },
      "card-shop": { en: "Card in a shop", hi: "दुकान में कार्ड" },
      "card-online": { en: "Card online", hi: "ऑनलाइन कार्ड" },
      wallet: { en: "Wallet", hi: "वॉलेट" },
    },
  },
  "payment.amount": cash("Amount taken", "कटी राशि", "How much was taken?", "कितने पैसे कटे?"),
  "payment.debitedOn": day("Taken on", "कटने की तारीख़", "What day was the money taken?", "पैसे किस दिन कटे?"),
  "payment.arrived": yesNo(
    "Payment went through",
    "भुगतान पहुँचा",
    "Did the other side receive the money, or did the cash come out?",
    "क्या दूसरे पक्ष को पैसे मिले, या नक़दी निकली?",
  ),
  "payment.returned": yesNo(
    "Money came back",
    "पैसे वापस आए",
    "Has your bank put the money back?",
    "क्या बैंक ने पैसे वापस डाले?",
  ),
  "payment.returnedOn": day("Came back on", "वापस आने की तारीख़", "What day did it come back?", "किस दिन वापस आए?"),
  "payment.reference": text("Reference number", "संदर्भ संख्या", "What is the payment reference?", "भुगतान संदर्भ क्या है?"),

  "charge.kind": {
    kind: "choice",
    label: { en: "What is wrong", hi: "क्या ग़लत है" },
    ask: { en: "What is wrong with the charge?", hi: "चार्ज में क्या ग़लत है?" },
    options: {
      fraud: { en: "I did not make it", hi: "मैंने नहीं किया" },
      double: { en: "I was charged twice", hi: "दो बार कटा" },
      other: { en: "Something else", hi: "कुछ और" },
    },
  },
  "charge.amount": cash("Amount", "राशि", "How much was the wrong charge?", "ग़लत चार्ज कितने का था?"),
  "charge.day": day("Date of the charge", "चार्ज की तारीख़", "What day was the charge?", "चार्ज किस दिन हुआ?"),
  "charge.alertOn": day(
    "Bank alerted you on",
    "बैंक की सूचना की तारीख़",
    "What day did your bank's message about it arrive?",
    "बैंक का संदेश किस दिन आया?",
  ),
  "charge.reported": yesNo(
    "You told the bank",
    "आपने बैंक को बताया",
    "Have you reported it to the bank?",
    "क्या आपने बैंक को बताया?",
  ),
  "charge.reportedOn": day(
    "You told the bank on",
    "आपने बैंक को बताया",
    "What day did you report it to the bank?",
    "आपने बैंक को किस दिन बताया?",
  ),
  "charge.shared": yesNo(
    "You shared a code or password",
    "आपने कोड या पासवर्ड बताया",
    "Did you share a one-time code, PIN or password with anyone?",
    "क्या आपने OTP, PIN या पासवर्ड किसी को बताया?",
  ),
  "charge.account": {
    kind: "choice",
    label: { en: "Account type", hi: "खाते का प्रकार" },
    ask: { en: "What kind of account was it?", hi: "खाता किस तरह का था?" },
    options: {
      basic: { en: "Basic savings (BSBD)", hi: "बेसिक बचत (BSBD)" },
      savings: { en: "Other savings account", hi: "अन्य बचत खाता" },
      "card-small": { en: "Credit card, limit up to ₹5 lakh", hi: "क्रेडिट कार्ड, सीमा ₹5 लाख तक" },
      "card-large": { en: "Credit card, limit above ₹5 lakh", hi: "क्रेडिट कार्ड, सीमा ₹5 लाख से ऊपर" },
    },
  },
  "charge.credit": yesNo(
    "Charged to a credit card",
    "क्रेडिट कार्ड पर कटा",
    "Was it on a credit card?",
    "क्या यह क्रेडिट कार्ड पर था?",
  ),
  "charge.statementOn": day(
    "Statement sent on",
    "स्टेटमेंट की तारीख़",
    "What is the date on the first statement that shows it?",
    "जिस पहले स्टेटमेंट में यह है उसकी तारीख़ क्या है?",
  ),

  "shop.problem": {
    kind: "choice",
    label: { en: "What happened", hi: "क्या हुआ" },
    ask: { en: "What went wrong?", hi: "क्या गड़बड़ हुई?" },
    options: {
      returned: { en: "I sent it back or cancelled", hi: "मैंने लौटाया या रद्द किया" },
      undelivered: { en: "It never arrived", hi: "सामान आया ही नहीं" },
      agreed: { en: "They agreed a refund but have not paid", hi: "रिफ़ंड माना, पर दिया नहीं" },
    },
  },
  "shop.online": yesNo(
    "Bought online",
    "ऑनलाइन ख़रीदा",
    "Did you buy it online, by phone or by app?",
    "क्या आपने ऑनलाइन, फ़ोन या ऐप से ख़रीदा?",
  ),
  "shop.price": cash("Amount paid", "भुगतान राशि", "How much did you pay?", "आपने कितना भुगतान किया?"),
  "shop.boughtOn": day("Bought on", "ख़रीद की तारीख़", "What day did you buy it?", "आपने किस दिन ख़रीदा?"),
  "shop.receivedOn": day("Received on", "मिलने की तारीख़", "What day did it reach you?", "यह आपको किस दिन मिला?"),
  "shop.cancelledOn": day(
    "Told them on",
    "उन्हें कब बताया",
    "What day did you tell them you were cancelling or returning it?",
    "आपने रद्द या वापसी के बारे में किस दिन बताया?",
  ),
  "shop.sentBack": yesNo(
    "Sent back",
    "वापस भेजा",
    "Have you sent it back, or did nothing need returning?",
    "क्या आपने वापस भेज दिया, या लौटाने को कुछ था ही नहीं?",
  ),
  "shop.refunded": yesNo("Refund arrived", "रिफ़ंड आया", "Has the refund arrived?", "क्या रिफ़ंड आया?"),
  "shop.dueBy": day(
    "Delivery promised by",
    "वादा की गई तारीख़",
    "What delivery date did they promise?",
    "डिलीवरी की कौन-सी तारीख़ बताई थी?",
    {
      en: "If they gave no date, use 30 days after you ordered.",
      hi: "तारीख़ नहीं दी थी तो ऑर्डर से 30 दिन बाद लिखें।",
    },
  ),
  "shop.extraTime": yesNo(
    "Missed a second deadline or refused",
    "दूसरी तारीख़ भी चूकी या मना किया",
    "Did you give them a second deadline that they missed, or did they refuse to deliver?",
    "क्या आपने दूसरी तारीख़ दी जो वे चूक गए, या उन्होंने मना किया?",
  ),
  "shop.agreedToWait": yesNo(
    "You agreed to wait longer",
    "आपने और रुकना माना",
    "Did you agree to a later delivery date?",
    "क्या आप बाद की तारीख़ पर राज़ी हुए?",
  ),

  "order.problem": {
    kind: "choice",
    label: { en: "What was wrong", hi: "क्या ग़लत था" },
    ask: { en: "What was wrong with the order?", hi: "ऑर्डर में क्या ग़लत था?" },
    options: {
      missing: { en: "Items were missing", hi: "सामान गायब था" },
      wrong: { en: "Wrong items came", hi: "ग़लत सामान आया" },
      bad: { en: "Damaged or unsafe", hi: "ख़राब या असुरक्षित" },
      dislike: { en: "I did not like it", hi: "मुझे पसंद नहीं आया" },
    },
  },
  "order.day": day("Order date", "ऑर्डर की तारीख़", "What day was the order?", "ऑर्डर किस दिन का था?"),
  "order.value": cash(
    "Value of those items",
    "उन चीज़ों की क़ीमत",
    "What did the missing or wrong items cost?",
    "गायब या ग़लत चीज़ों की क़ीमत क्या थी?",
  ),
  "order.items": text("Items affected", "प्रभावित सामान", "Which items?", "कौन-सी चीज़ें?"),
  "order.refunded": yesNo(
    "Already refunded",
    "रिफ़ंड मिल चुका",
    "Have they already refunded those items?",
    "क्या वे पैसे लौटा चुके हैं?",
  ),

  "product.faulty": yesNo(
    "It is faulty",
    "यह ख़राब है",
    "Is it faulty, or not what was described?",
    "क्या यह ख़राब है, या बताए अनुसार नहीं है?",
  ),
  "product.faultOn": day(
    "Fault appeared on",
    "ख़राबी दिखने की तारीख़",
    "What day did the fault appear?",
    "ख़राबी किस दिन दिखी?",
  ),
  "product.misused": yesNo(
    "Damaged by accident or misuse",
    "दुर्घटना या ग़लत इस्तेमाल",
    "Was it dropped, soaked or used in a way it was not made for?",
    "क्या यह गिरा, भीगा या ग़लत तरह से इस्तेमाल हुआ?",
  ),
  "product.fixed": yesNo(
    "Already put right",
    "ठीक किया जा चुका",
    "Has the seller already repaired, replaced or refunded it?",
    "क्या विक्रेता ने मरम्मत, बदलाव या रिफ़ंड कर दिया?",
  ),

  "promise.exists": yesNo(
    "They put it in writing",
    "उन्होंने लिखकर दिया",
    "Do you have their promise in writing: a contract, a policy or an email?",
    "क्या उनका वादा लिखित में है: अनुबंध, नीति या ईमेल?",
  ),
  "promise.quote": text(
    "Their words",
    "उनके शब्द",
    "What exactly did they write? Copy their words.",
    "उन्होंने ठीक-ठीक क्या लिखा? उनके शब्द कॉपी करें।",
  ),
  "promise.amount": cash(
    "Amount promised",
    "वादा की गई राशि",
    "How much does it say they owe you?",
    "उसमें कितनी राशि बनती है?",
  ),
  "promise.dueOn": day("Due by", "देय तारीख़", "By what day should they have paid?", "उन्हें किस दिन तक देना था?"),
  "promise.paid": yesNo("Paid", "भुगतान हुआ", "Have they paid you?", "क्या उन्होंने भुगतान कर दिया?"),
  "invoice.business": yesNo(
    "Client is a business",
    "ग्राहक एक कंपनी है",
    "Is your client a business or a public body?",
    "क्या आपका ग्राहक कोई कंपनी या सरकारी संस्था है?",
  ),
  "invoice.workDone": yesNo(
    "You did the work",
    "काम पूरा किया",
    "Did you deliver the work you agreed?",
    "क्या आपने तय काम पूरा किया?",
  ),
} as const satisfies Record<string, FactDef>;

export type FactKey = keyof typeof FACTS;
export type FactMap = Partial<Record<FactKey, Fact>>;
export const factDef = (key: FactKey): FactDef => FACTS[key];
export const isFactKey = (key: string): key is FactKey => Object.hasOwn(FACTS, key);

export const fact = (value: Value | null, extra: Partial<Fact> = {}): Fact => ({
  value,
  by: "user",
  confirmed: true,
  at: "",
  ...extra,
});
/** Test and demo helper: plain values in, user facts out. */
export const factsFrom = (values: Partial<Record<FactKey, Value | null>>): FactMap =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, fact(v)]));

/** Great-circle distance in whole kilometres, the method named in EC 261 Article 7(4). */
export function distanceKm(a: Airport, b: Airport): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
}
