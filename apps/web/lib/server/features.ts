import "server-only";
/** What this deployment can do. Screens hide what is not connected rather than showing a dead button. */
export const features = () => ({
  google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  model: Boolean(process.env.GROQ_API_KEY || (process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_AI_TOKEN)),
  voice: Boolean(process.env.GROQ_API_KEY),
  see: Boolean(process.env.GROQ_API_KEY),
  email: process.env.RESEND_API_KEY && process.env.RESEND_WEBHOOK_SECRET ? (process.env.INBOUND_DOMAIN ?? null) : null,
  paypal: Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET),
  push: process.env.NEXT_PUBLIC_VAPID_KEY ?? null,
});
export type Features = ReturnType<typeof features>;
