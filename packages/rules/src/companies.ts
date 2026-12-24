import { AIRLINES, type CaseType } from "@owed/core";

/** A company, the kinds of case it can cause, and the rule packs that reach it. */
export type Company = { name: string; types: CaseType[]; packs: ("in" | "eu" | "us")[] };

const INDIAN_AIRLINES = new Set(["Air India", "IndiGo", "SpiceJet", "Akasa Air", "Air India Express"]);
const AMERICAN_AIRLINES = new Set(["United", "American Airlines", "Delta", "Southwest", "JetBlue"]);
const indian = (types: CaseType[], names: string[]): Company[] => names.map((name) => ({ name, types, packs: ["in"] }));

export const COMPANIES: readonly Company[] = [
  // EU rules reach any airline leaving an EU airport, so every airline has them.
  ...Object.values(AIRLINES).map(
    ([name]): Company => ({
      name,
      types: ["flight"],
      packs: INDIAN_AIRLINES.has(name) ? ["in", "eu"] : AMERICAN_AIRLINES.has(name) ? ["us", "eu"] : ["eu"],
    }),
  ),
  ...indian(
    ["payment", "charge"],
    [
      "State Bank of India",
      "HDFC Bank",
      "ICICI Bank",
      "Axis Bank",
      "Kotak Mahindra Bank",
      "Punjab National Bank",
      "Bank of Baroda",
      "Canara Bank",
      "IDFC First Bank",
      "Yes Bank",
    ],
  ),
  ...indian(["order", "refund"], ["Zomato", "Swiggy", "Blinkit", "Zepto", "BigBasket"]),
  ...indian(["refund", "product"], ["Amazon India", "Flipkart", "Myntra", "Meesho", "Nykaa"]),
];
