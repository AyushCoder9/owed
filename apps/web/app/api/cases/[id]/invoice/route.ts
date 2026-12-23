import { digitsOf } from "@owed/core";
import { z } from "zod";
import { context } from "../../../../../lib/server/actions";
import { forUser, Refusal, readJson } from "../../../../../lib/server/http";
import { createInvoice, invoiceStatus } from "../../../../../lib/server/paypal";

type P = { id: string };
const Body = z.object({ email: z.email().max(200) });
export const POST = forUser<P>(async ({ req, store, params }) => {
  const { email } = await readJson(req, Body);
  const { case: c } = await store.get(params.id);
  const amount = c.type === "invoice" ? c.decision?.total[0] : undefined;
  if (!amount) throw new Refusal(409, "not-now", "This case has no amount to invoice.", "Finish the questions first.");
  const old = (await store.invoices()).find((i) => i.caseId === c.id);
  if (old) return { id: old.id, status: old.status, link: old.link };
  const made = await createInvoice({
    key: c.id,
    email,
    currency: amount.currency,
    value: (amount.minor / 10 ** digitsOf(amount.currency)).toFixed(digitsOf(amount.currency)),
    note: String(c.facts["promise.quote"]?.value ?? "Work delivered"),
  });
  await store.saveInvoice({ ...made, caseId: c.id });
  return made;
}, 10);
/** Asks PayPal, and closes the case once the invoice is paid. */
export const GET = forUser<P>(async ({ store, params }) => {
  const row = (await store.invoices()).find((i) => i.caseId === params.id);
  if (!row) return { status: null };
  const status = await invoiceStatus(row.id);
  if (status !== row.status) await store.saveInvoice({ ...row, status });
  if (status === "PAID") {
    const { case: c } = await store.get(params.id),
      amount = c.decision?.total[0];
    if (c.state !== "settled" && amount)
      await store.act(
        c.id,
        `paypal-${row.id}`,
        [{ type: "settle", amount }],
        context((await store.settings()).timeZone),
      );
  }
  return { id: row.id, status, link: row.link };
}, 20);
