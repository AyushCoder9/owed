import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  airportByCode,
  classify,
  findAirports,
  fixDigits,
  latestDay,
  locate,
  parseMoney,
  readFacts,
  redact,
  toIcs,
} from "../src";

describe("masking personal details", () => {
  it.each([
    ["Card 4111 1111 1111 1111 used", "card"],
    ["mail me at asha.rao@example.com", "email"],
    ["pay asha@okaxis now", "upi"],
    ["Aadhaar 2345 6789 0123", "id"],
    ["PAN ABCDE1234F", "id"],
    ["IBAN DE89 3704 0044 0532 0130 00", "account"],
    ["A/c no. XXXXXX4821 debited", "account"],
    ["call +91 98765 43210", "phone"],
    ["call 9876543210", "phone"],
  ])("%s", (text, kind) => {
    const r = redact(text);
    expect(r.found.map((f) => f.kind)).toContain(kind);
    expect(r.text).toHaveLength(text.length);
    expect(r.text).toContain("•");
  });
  it.each([
    "Total ₹1,24,500.00 on 12/12/2026",
    "Order LO-20418 for €129.00",
    "Flight XR 418 at 14:25",
    "1234 5678 9012 3456",
  ])("leaves %s alone", (t) => expect(redact(t).text).toBe(t));
  it("keeps words we need as proof", () =>
    expect(redact("UPI Ref 6335129077", [{ start: 8, end: 18 }]).text).toBe("UPI Ref 6335129077"));
  it("never changes the length, so highlights stay in place", () =>
    fc.assert(
      fc.property(fc.string(), (s) => {
        expect(redact(s).text).toHaveLength(s.length);
      }),
    ));
});

describe("reading", () => {
  it.each([
    ["Your flight 6E 2341 from Delhi was cancelled. PNR ABC123", "flight"],
    ["Rs 500 debited via UPI, transaction failed", "payment"],
    ["This charge was unauthorised", "charge"],
    ["Security deposit under the lease with your landlord", "deposit"],
    ["INVOICE 12, net 30, amount due €50", "invoice"],
    ["The kettle is faulty and under warranty", "product"],
    ["Blinkit order, item missing", "order"],
    ["Your refund was approved", "refund"],
    ["hello there", null],
  ])("%s", (text, type) => expect(classify(text).type).toBe(type));
  const value = (text: string, key: string, hint?: Parameters<typeof readFacts>[1]) =>
    readFacts(text, hint).facts.find((f) => f.key === key)?.value;
  it("knows real airlines and whether they are European", () => {
    const text = "Lufthansa flight LH 761, DEL to FRA on 3 Nov 2026, 4 hours 5 minutes late";
    expect([
      value(text, "company"),
      value(text, "flight.euCarrier"),
      value(text, "flight.delay"),
      value(text, "flight.day"),
    ]).toEqual(["Lufthansa", true, 245, "2026-11-03"]);
    expect(value(text, "flight.from")).toMatchObject({ code: "DEL", country: "IN" });
    expect(value(text, "flight.to")).toMatchObject({ code: "FRA" });
  });
  it("handles arrivals after midnight", () =>
    expect(value("Flight AF 226\nScheduled arrival 23:10\nActual arrival 02:40", "flight.delay")).toBe(210));
  it("reads am and pm", () =>
    expect(value("Flight AF 226\nScheduled arrival 11:10 am\nActual arrival 2:40 pm", "flight.delay")).toBe(210));
  it("reads other shapes", () => {
    expect(value("ATM cash not dispensed, Rs. 5,000 debited on 02-12-2026", "payment.kind")).toBe("atm");
    expect(value("Paid to merchant by UPI ₹90 failed", "payment.kind")).toBe("upi-merchant");
    expect(value("Zomato: wrong item came", "order.problem")).toBe("wrong");
    expect(value("Your order was not delivered. Order date: 3 Nov 2026", "shop.problem", "refund")).toBe("undelivered");
    expect(value("You charged me twice, $40.00 on Nov 3, 2026", "charge.kind", "charge")).toBe("double");
    expect(
      value("The deposit of $900 shall be returned within 30 days. Return by 1 Nov 2026", "promise.exists", "deposit"),
    ).toBe(true);
  });
  it("never crashes and always points inside the text", () =>
    fc.assert(
      fc.property(
        fc.string({ maxLength: 300 }),
        fc.constantFrom("flight", "payment", "order", "invoice", "charge", "product", "refund", "deposit"),
        (s, type) => {
          for (const f of readFacts(s, type as "flight").facts) {
            expect(f.end).toBeLessThanOrEqual(s.length);
            expect(f.start).toBeLessThan(f.end);
          }
        },
      ),
    ));
  it("finds a quote across line breaks, or not at all", () => {
    expect(locate("arrived\n  three hours late", "Arrived three hours")).toEqual({ start: 0, end: 21 });
    expect(locate("arrived", "four hours")).toBeNull();
    expect(locate("x", " ")).toBeNull();
  });
  it("finds the latest date", () => expect(latestDay("1 Nov 2026 then 4 Nov 2026")).toBe("2026-11-04"));
  it("reads money inside text", () => expect(parseMoney("about ₹90 only")?.minor).toBe(9000));
});

it("finds airports by code and city", () => {
  expect(airportByCode("cdg")).toMatchObject({ city: "Paris", country: "FR" });
  expect(airportByCode("ZZZ")).toBeNull();
  expect(findAirports("BOM")[0]?.code).toBe("BOM");
  expect(findAirports("london").map((a) => a.code)).toContain("LHR");
  expect(findAirports("l")).toEqual([]);
});

it("writes a calendar other apps can read", () => {
  const ics = toIcs(
    [{ id: "a", on: "2026-12-31", title: "Reply due, Aurelle", note: `${"One; two\nthree ".repeat(8)}हिन्दी` }],
    "2026-12-20T09:00:00.000Z",
  );
  expect(ics).toContain("DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101");
  expect(ics).toContain("SUMMARY:Reply due\\, Aurelle");
  expect(ics).toContain("DTSTAMP:20261220T090000Z");
  for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
});

describe("putting back digits a photo got wrong", () => {
  it.each([
    ["Total paid: €25o.00", "Total paid: €250.00"],
    ["Total paid: €10o.0o", "Total paid: €100.00"],
    ["Scheduled arrival og:14", "Scheduled arrival 09:14"],
    ["due within 3o days", "due within 30 days"],
    ["paid ₹1l,500", "paid ₹11,500"],
  ])("%s", (seen, meant) => expect(fixDigits(seen)).toBe(meant));
  it.each(["Food to go", "Flight LO 1", "good 2 go", "Order VC-302", "10 oz", "log:in", "2 of 3", "Lol 5"])(
    "leaves %s alone",
    (t) => expect(fixDigits(t)).toBe(t),
  );
  it("never changes the length, so highlights stay in place", () => {
    const t = "€25o.00 og:14 3o l0o";
    expect(fixDigits(t)).toHaveLength(t.length);
  });
  it("asks for an amount it can't read, and never takes half of it", () => {
    const read = (doc: string) => readFacts(doc, "refund").facts.find((f) => f.key === "shop.price")?.value;
    expect(read("Total paid: €25x.00")).toBeUndefined();
    expect(read("Total paid: €250.00.")).toEqual({ minor: 25000, currency: "EUR" });
  });
});
