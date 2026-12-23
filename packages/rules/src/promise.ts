import { all, daysOver, is, type Rule } from "@owed/core";

const base = {
  title: { en: "They promised it in writing", hi: "उन्होंने लिखित वादा किया" },
  inForce: { from: "1900-01-01", to: null },
  datedBy: "promise.dueOn" as const,
  source: {
    publisher: "Your own document",
    reference: "The contract, policy or message you added",
    url: "",
    quote: "",
    checkedOn: "2026-12-23",
  },
  scope: all(),
  amount: (f: Parameters<NonNullable<Rule["amount"]>>[0]) => ({
    sure: f.money("promise.amount"),
    steps: [
      { text: { en: "What their own words say", hi: "उनके अपने शब्दों के अनुसार" }, amount: f.money("promise.amount") },
    ],
  }),
  remedy: { en: "Keep the promise they made in writing.", hi: "लिखित वादा पूरा करें।" },
  payWithin: { days: 14, calendar: "calendar" as const },
  notes: [
    {
      en: "This rests on their own words, not on a law we have checked for your country.",
      hi: "यह उनके अपने शब्दों पर टिका है, आपके देश के जाँचे हुए क़ानून पर नहीं।",
    },
  ],
};
const broken = all(is("promise.exists", true), is("promise.paid", false), daysOver("promise.dueOn", "today", 0));

/** Works in every country, because it relies on what the organisation itself wrote. */
export const promises: Rule[] = [
  { ...base, id: "any.promise", family: "any.promise", slot: "promise", types: ["deposit"], when: broken },
  {
    ...base,
    id: "any.invoice",
    family: "any.invoice",
    slot: "promise",
    types: ["invoice"],
    when: all(is("invoice.workDone", true), broken),
  },
  {
    ...base,
    id: "any.promise.extra",
    family: "any.promise.extra",
    slot: "goods",
    optIn: "promise.exists",
    types: ["flight", "payment", "charge", "refund", "order", "product"],
    when: broken,
  },
];
