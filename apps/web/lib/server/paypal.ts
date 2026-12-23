import "server-only";
import { z } from "zod";
import { Refusal } from "./http";

/** Sandbox only. No real money can move through this. */
const BASE = "https://api-m.sandbox.paypal.com";
async function call(path: string, init: RequestInit = {}): Promise<unknown> {
  const { PAYPAL_CLIENT_ID: id, PAYPAL_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret) throw new Refusal(503, "no-paypal", "PayPal isn't connected yet.", "Send the letter instead.");
  const auth = await fetch(`${BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(10_000),
  });
  if (!auth.ok) throw new Error("PayPal sign-in failed");
  const { access_token } = z.object({ access_token: z.string() }).parse(await auth.json());
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${access_token}`, "content-type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`PayPal answered ${res.status}`);
  return res.status === 204 ? null : res.json().catch(() => null);
}
const Invoice = z.object({
  id: z.string(),
  status: z.string(),
  detail: z.object({ metadata: z.object({ recipient_view_url: z.url().optional() }).optional() }).optional(),
});
const safeId = (id: string) => encodeURIComponent(id);

export async function createInvoice(x: { key: string; email: string; currency: string; value: string; note: string }) {
  const draft = z.object({ href: z.string() }).parse(
    await call("/v2/invoicing/invoices", {
      method: "POST",
      headers: { "PayPal-Request-Id": x.key },
      body: JSON.stringify({
        detail: { currency_code: x.currency, note: "Raised with Owed" },
        primary_recipients: [{ billing_info: { email_address: x.email } }],
        items: [
          { name: x.note.slice(0, 180), quantity: "1", unit_amount: { currency_code: x.currency, value: x.value } },
        ],
      }),
    }),
  );
  const id = draft.href.split("/").at(-1)!;
  await call(`/v2/invoicing/invoices/${safeId(id)}/send`, {
    method: "POST",
    body: JSON.stringify({ send_to_invoicer: false }),
  });
  const made = Invoice.parse(await call(`/v2/invoicing/invoices/${safeId(id)}`));
  return { id: made.id, status: made.status, link: made.detail?.metadata?.recipient_view_url ?? null };
}
export const invoiceStatus = async (id: string) =>
  Invoice.parse(await call(`/v2/invoicing/invoices/${safeId(id)}`)).status;
