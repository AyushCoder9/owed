import {
  type Action,
  apply,
  type Case,
  type CaseType,
  type Doc,
  type FactKey,
  newCase,
  readFacts,
  redact,
  type Text,
  type Value,
} from "@owed/core";
import { RULES } from "@owed/rules";

/** Every company, person and document here is invented. The rules applied to them are real. */
export type Sample = {
  id: string;
  type: CaseType;
  label: Text;
  hint: Text;
  /** The day the demo pretends it is, so results never change. */
  today: string;
  docs: { id: string; name: string; kind: Doc["kind"]; text: string }[];
  /** Answers the visitor would give to our questions. */
  answers: Partial<Record<FactKey, Value>>;
  /** A company reply to open later. */
  reply: string;
  style: "suitcase" | "phone" | "bag" | "parcel" | "tube" | "coat";
};

export const SAMPLES: Sample[] = [
  {
    id: "flight",
    type: "flight",
    style: "suitcase",
    today: "2026-12-10",
    label: { en: "Flight to Paris, 3h 10m late", hi: "पेरिस की उड़ान, 3 घंटे 10 मिनट देर" },
    hint: { en: "Boarding pass and delay notice", hi: "बोर्डिंग पास और देरी सूचना" },
    docs: [
      {
        id: "s-flight",
        name: "delay-notice.pdf",
        kind: "pdf",
        text: `AURELLE AIR
Delay notice for passengers

Airline: Aurelle Air
Flight XR 418
Athens (ATH) to Paris (CDG)
Date of flight: 28 November 2026

Scheduled arrival 14:25
Actual arrival 17:35

Total fare paid: €212.40
Booking: online

We are sorry that your flight arrived late.
The delay was caused by a technical issue with the aircraft.`,
      },
    ],
    answers: { "flight.euCarrier": true, "flight.extraordinary": false },
    reply: `Dear passenger,

Thank you for contacting Aurelle Air. The delay was caused by a technical issue, which is outside our control. As a goodwill gesture we can offer you a voucher worth €75.

Aurelle Air Customer Care`,
  },
  {
    id: "upi",
    type: "payment",
    style: "phone",
    today: "2026-12-12",
    label: { en: "UPI payment stuck for 8 days", hi: "UPI भुगतान 8 दिन अटका" },
    hint: { en: "Bank messages", hi: "बैंक संदेश" },
    docs: [
      {
        id: "s-upi",
        name: "bank-messages.txt",
        kind: "text",
        text: `Bank: Northgate Bank

01-Dec-2026 18:42
Your account is debited by ₹2,450.00 on 01-Dec-2026 for UPI transfer to a beneficiary. UPI Ref 633512907714.

01-Dec-2026 18:43
UPI transfer of ₹2,450.00 failed. The beneficiary was not credited. Any amount taken will be returned.

09-Dec-2026 11:05
₹2,450.00 has been reversed to your account on 09-Dec-2026. UPI Ref 633512907714.`,
      },
    ],
    answers: {},
    reply: `Dear customer,

Your UPI amount has already been credited to your account. As per our policy, compensation must be claimed within 24 hours of the failed transaction.

Northgate Bank`,
  },
  {
    id: "food",
    type: "order",
    style: "bag",
    today: "2026-12-06",
    label: { en: "Food order with items missing", hi: "खाने के ऑर्डर में सामान गायब" },
    hint: { en: "Bill and WhatsApp chat", hi: "बिल और WhatsApp चैट" },
    docs: [
      {
        id: "s-food-bill",
        name: "order-bill.pdf",
        kind: "pdf",
        text: `App: Tiffin Lane
Order date: 5 December 2026

1 x Paneer thali          ₹260.00
2 x Garlic naan           ₹120.00
1 x Mango lassi           ₹110.00
1 x Gulab jamun           ₹110.00
Delivery                   ₹35.00
Total paid                ₹635.00`,
      },
      {
        id: "s-food-chat",
        name: "whatsapp-chat.txt",
        kind: "chat",
        text: `[05/12/2026, 20:41] You: Hi, my order just came. Missing: garlic naan and gulab jamun. Together they cost ₹230.00
[05/12/2026, 20:44] Tiffin Lane: Sorry to hear that. Please share a photo of what you received.
[05/12/2026, 20:46] You: Photo attached. The bag was sealed.
[05/12/2026, 20:58] Tiffin Lane: We are looking into it.`,
      },
    ],
    answers: { "order.refunded": false },
    reply: `Hi,

We are looking into it and request your patience. Our policy says refunds are only possible within 10 minutes of delivery. We can add ₹50 credits to your wallet.

Team Tiffin Lane`,
  },
  {
    id: "refund",
    type: "refund",
    style: "parcel",
    today: "2026-12-04",
    label: { en: "Refund promised, never arrived", hi: "रिफ़ंड का वादा, पर आया नहीं" },
    hint: { en: "Order email and courier receipt", hi: "ऑर्डर ईमेल और कूरियर रसीद" },
    docs: [
      {
        id: "s-refund",
        name: "order-email.eml",
        kind: "email",
        text: `Store: Lumen & Oak
Online order LO-20418
Order date: 30 October 2026

Desk lamp, brass
Total paid: €129.00 including standard delivery

Delivered on 4 November 2026
Return requested on 12 November 2026
Your return request is accepted. We will be in touch about your refund.`,
      },
    ],
    answers: { "shop.problem": "returned", "shop.sentBack": true, "shop.refunded": false },
    reply: `Hello,

Your request has been escalated to our finance team and they will revert shortly.

Lumen & Oak`,
  },
  {
    id: "invoice",
    type: "invoice",
    style: "tube",
    today: "2026-12-15",
    label: { en: "Freelance invoice, 3 weeks overdue", hi: "फ़्रीलांस इनवॉइस, 3 हफ़्ते बकाया" },
    hint: { en: "The invoice you sent", hi: "आपका भेजा इनवॉइस" },
    docs: [
      {
        id: "s-invoice",
        name: "invoice-027.pdf",
        kind: "pdf",
        text: `INVOICE 027
Bill to: Harbour & Finch GmbH
Invoice date: 25 October 2026

Brand illustration, 6 pieces
Amount due: €1,800.00

Payment is due within 30 days of the invoice date.
Due date: 24 November 2026`,
      },
    ],
    answers: { "invoice.business": true, "invoice.workDone": true, "promise.paid": false },
    reply: `Hi,

Sorry, our accountant is away. We will pay €900 this month and look into the rest in due course.

Harbour & Finch`,
  },
  {
    id: "nothing",
    type: "refund",
    style: "coat",
    today: "2026-12-10",
    label: { en: "Coat from a shop, changed my mind", hi: "दुकान का कोट, मन बदल गया" },
    hint: { en: "Till receipt. Nothing is owed here", hi: "दुकान की रसीद। यहाँ कुछ नहीं बनता" },
    docs: [
      {
        id: "s-nothing",
        name: "till-receipt.jpg",
        kind: "image",
        text: `Store: Marlow Street Outfitters
Till receipt, in-store purchase
Date: 14 November 2026

Wool coat, navy, size M
Total: €189.00

Thank you for shopping with us.`,
      },
    ],
    answers: {
      "shop.problem": "returned",
      "shop.sentBack": false,
      "shop.refunded": false,
      "shop.receivedOn": "2026-11-14",
      "shop.cancelledOn": "2026-12-09",
    },
    reply: "",
  },
];

/** The receipt a visitor drags onto the timeline in the refund case. */
export const COURIER_RECEIPT = {
  id: "s-courier",
  name: "courier-receipt.jpg",
  kind: "image" as const,
  text: `Parcel receipt
Handed in: 13 November 2026
To: Lumen & Oak, Returns
Weight: 2.1 kg`,
};

export const STATEMENT = `Date        Details                          Amount
2026-08-14  AUTOPAY Reelhouse Premium        ₹499.00
2026-08-19  UPI Corner Grocers               ₹842.00
2026-09-03  AUTOPAY Cloudshelf Storage       ₹130.00
2026-09-14  AUTOPAY Reelhouse Premium        ₹499.00
2026-10-03  AUTOPAY Cloudshelf Storage       ₹130.00
2026-10-14  AUTOPAY Reelhouse Premium        ₹499.00
2026-10-22  UPI Corner Grocers               ₹1,210.00
2026-11-03  AUTOPAY Cloudshelf Storage       ₹130.00
2026-11-14  AUTOPAY Reelhouse Premium        ₹649.00
2025-12-28  AUTOPAY Stride Fitness Annual    ₹4,999.00
2024-12-28  AUTOPAY Stride Fitness Annual    ₹4,999.00`;

/** Invented results, shown in the demo only and labelled as sample data. */
export const SAMPLE_OUTCOMES = [
  { company: "Aurelle Air", type: "flight" as const, people: 64, paid: 47, days: 21 },
  { company: "Northgate Bank", type: "payment" as const, people: 112, paid: 95, days: 9 },
  { company: "Tiffin Lane", type: "order" as const, people: 38, paid: 22, days: 4 },
  { company: "Lumen & Oak", type: "refund" as const, people: 12, paid: 7, days: 16 },
];

export function docFrom(
  d: Sample["docs"][number],
  at: string,
  hint: CaseType | null,
): Extract<Action, { type: "add-doc" }> {
  const reading = readFacts(d.text, hint);
  const { text } = redact(d.text, reading.facts);
  return {
    type: "add-doc",
    caseType: hint ?? reading.type,
    facts: reading.facts,
    doc: { id: d.id, name: d.name, kind: d.kind, text, addedAt: at },
  };
}

/** Runs a sample up to the point where the answer is known. */
export function openSample(s: Sample): Case {
  const ctx = { today: s.today, at: `${s.today}T09:00:00.000Z`, rules: RULES };
  let c = newCase(`demo-${s.id}`, s.today);
  for (const d of s.docs) c = apply(c, docFrom(d, ctx.at, s.type), ctx);
  for (const [key, value] of Object.entries(s.answers))
    c = apply(c, { type: "set-fact", key: key as FactKey, value }, ctx);
  return c;
}
