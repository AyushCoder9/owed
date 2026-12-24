import type { CaseType, Rule } from "@owed/core";
import { europe } from "./eu";
import { india } from "./in";
import { promises } from "./promise";
import { unitedStates } from "./us";

export { COMPANIES, type Company } from "./companies";

export const RULES: readonly Rule[] = [...india, ...europe, ...unitedStates, ...promises];
export const ruleById = (id: string) => RULES.find((r) => r.id === id);

/** Company policies we hold a dated copy of. Used to check what a company claims in a reply. */
export type Policy = {
  id: string;
  company: string;
  clause: string;
  quote: string;
  url: string;
  from: string;
  copy: string;
};
const ZOMATO = {
  company: "Zomato",
  url: "https://www.zomato.com/policies/terms-of-service/",
  from: "2026-02-19",
  copy: "zomato-terms-2026-02.txt",
};
const BLINKIT = {
  company: "Blinkit",
  url: "https://blinkit.com/terms",
  from: "2026-02-01",
  copy: "blinkit-terms-2026-02.txt",
};
export const POLICIES: readonly Policy[] = [
  {
    ...BLINKIT,
    id: "blinkit.wrong",
    clause: "Returns & Refunds",
    quote: "if the product is damaged, defective, expired at the time of delivery or incorrectly delivered",
  },
  {
    ...BLINKIT,
    id: "blinkit.proof",
    clause: "Returns & Refunds",
    quote:
      "You will be required to share proof of the issue (including images/ video) before any resolution can be provided.",
  },
  {
    ...BLINKIT,
    id: "blinkit.time",
    clause: "Returns & Refunds",
    quote:
      "All refunds for permitted returns and permitted cancellations will be processed within 7 working days from the date of return/ cancellation approval of the product subject to satisfactory checks.",
  },
  {
    ...ZOMATO,
    id: "zomato.proof",
    clause: "Cancellation and refund policy, iii",
    quote: "You will be required to share the proof of the same before any resolution can be provided.",
  },
  {
    ...ZOMATO,
    id: "zomato.permission",
    clause: "Cancellation and refund policy, i",
    quote:
      "No replacement / refund / or any other resolution will be provided without Restaurant Partner’s’ permission.",
  },
  {
    ...ZOMATO,
    id: "zomato.method",
    clause: "Cancellation and refund policy, v",
    quote:
      "All refunds shall be processed in the same manner as they are received, unless refunds have been provided to You in the form of credits",
  },
];

/** Who to go to when the organisation will not answer. */
export type Regulator = { name: string; url: string; when: string };
export function regulatorFor(type: CaseType, ruleId: string | undefined): Regulator | null {
  const pack = ruleId?.split(".")[0];
  if (pack === "in") {
    if (type === "payment" || type === "charge")
      return {
        name: "RBI Ombudsman",
        url: "https://cms.rbi.org.in",
        when: "after 30 days without a proper answer from the bank",
      };
    if (type === "flight")
      return { name: "AirSewa", url: "https://airsewa.gov.in", when: "once the airline has refused or gone quiet" };
    return {
      name: "National Consumer Helpline",
      url: "https://consumerhelpline.gov.in",
      when: "once the company has refused or missed its month",
    };
  }
  if (pack === "eu") {
    if (type === "flight")
      return {
        name: "National enforcement body for air passengers",
        url: "https://transport.ec.europa.eu/transport-themes/passenger-rights/national-enforcement-bodies-neb_en",
        when: "once the airline has refused or not replied",
      };
    return {
      name: "European Consumer Centre",
      url: "https://www.eccnet.eu",
      when: "when the seller is in another EU country",
    };
  }
  if (pack === "us") {
    if (type === "flight")
      return {
        name: "US Department of Transportation",
        url: "https://www.transportation.gov/airconsumer/file-consumer-complaint",
        when: "once the airline has refused or not replied",
      };
    if (type === "charge")
      return {
        name: "Consumer Financial Protection Bureau",
        url: "https://www.consumerfinance.gov/complaint/",
        when: "once the bank has refused or missed its deadline",
      };
    return {
      name: "Federal Trade Commission",
      url: "https://reportfraud.ftc.gov",
      when: "to report a seller that will not refund",
    };
  }
  return null;
}
