# Owed: implementation plan

Last updated: 23 December 2026. Status: built and live, except the items in [decision 3](decisions/003-changes-from-the-plan.md) and the features waiting for a key (see `.env.example`). "Owed" is a working name (see [section 20](#20-open-decisions)).

Numbers marked **target** are goals we have not measured yet. Items marked **to confirm** come from secondary sources and must be checked against the official text before we code them.

## 1. The product

**Companies have AI answering you. Owed is the AI on your side.**

Drop in a receipt, an email or a photo. Owed works out whether an organisation owes you money, shows the exact rule that says so, writes the claim, and keeps following up until it is settled.

**Who it is for:** anyone dealing with an organisation. Shoppers, travellers, tenants, students, patients, freelancers.

**The promise, in order of importance**
1. It never invents a right you don't have. If the rules don't support a claim, it says so.
2. Every claim shows its proof: your document, highlighted, next to the rule, quoted.
3. You always know whose turn it is: yours or theirs.

**What it is not:** a law firm, a robot lawyer, or a payment company. It never holds money and never asks for card numbers. DoNotPay's [FTC order](https://www.centerconsulting.com/ai-library/milestones/2025-ftc-donotpay-robot-lawyer) ($193,000) came from claiming lawyer-level ability without evidence, so we publish measured accuracy and make no such claim.

### Why it can stand out

| Existing product | What it does | What we do differently |
|---|---|---|
| [Pine AI](https://www.19pine.ai/) | Phones companies for you | Its home page shows no cited rules, no practice step and no results by company. We show all three. |
| [Invoscan](https://invoscan.app/), [ClaimCue](https://claimcue.app/), [Purchy](https://www.purchy.app/) | Track receipts, warranties and return windows. Invoscan also advertises automatic price-drop claims | They focus on reminders and drafts. We decide eligibility, prove it and follow up. |
| [Rightful](https://rightful-nu.vercel.app/) | Drafts refund complaints with checked policy quotes | Closest in spirit. Our focus is dated legal rules, evidence linked to the exact spot, practice rounds, reply checking and a public benchmark. |

We read their public pages and search excerpts, not the products themselves. Three things we did not see in any of them:
- **Rules as dated, tested data.** The law that applies depends on the day it happened.
- **A practice round** where a simulated company agent attacks your claim before you send it.
- **A reply checker** that catches made-up policies. In [one study](https://hdsr.mitpress.mit.edu/pub/rcu10qkc/release/2), company-side agents invented a policy to refuse a refund and confirmed a payment that never happened.

## 2. Features

Every feature ships in the real app and is playable in the demo.

| # | Feature | What the user gets | Done when |
|---|---|---|---|
| 1 | **Add anything** | Photo, PDF, forwarded email, pasted chat, voice note, WhatsApp export | Each input type creates a case from a real sample file |
| 2 | **Read it on your device** | Text is read in the browser. Originals stay on the device unless backup is turned on | Network log shows no original file leaving the browser by default |
| 3 | **Facts with proof** | Every date and amount links to the highlighted spot it came from. Tap to correct it | No fact can be saved without a source or a "you told us" mark |
| 4 | **Am I owed?** | Yes, no, or "I need one more thing", with the amount and the rule | Decided by code, never by a language model |
| 5 | **What if** | Change a fact and watch the answer change | Moving arrival from 3h10 to 2h50 late removes the EU claim |
| 6 | **Evidence board** | Timeline of what was promised, what happened and what proof is missing | Missing proof is listed with how to get it |
| 7 | **Claim writer** | A letter in your language and theirs, with quotes you can tap | Every quote matches its stored source exactly |
| 8 | **Practice round** | A simulated company agent pushes back. You see the weak points and fix them | Five company behaviours, including one that lies |
| 9 | **Send from your own account** | Opens your mail app, a form guide, or a call script. You press send | Nothing leaves without an explicit action by the user |
| 10 | **Reply checker** | Paste or forward their reply. It flags dodges, contradictions and invented policy | Each flag quotes both the reply and the real policy |
| 11 | **Whose turn** | One sign on every case: your turn, their turn, back with you | Derived from case state, never set by hand |
| 12 | **Follow-up** | Deadlines, push notifications, calendar feed, next step, right regulator | Survives redeploys and clock changes in tests |
| 13 | **Unpaid work** | Freelancers chase late invoices, with a PayPal invoice in the sandbox | Sandbox invoice created, paid and reconciled |
| 14 | **Subscriptions** | Finds renewals in statements you add, and writes the cancellation | Detects known renewals in sample statements |
| 15 | **What works** | Anonymous, opt-in results by company and case type | Hidden until at least 20 people contribute to a group |
| 16 | **Your data** | Export everything, delete everything, see every access | Deletion is verified by a test that searches all stores |

### Case types at launch

| Case | India | EU | US | Everywhere else |
|---|---|---|---|---|
| Flight cancelled or late | Yes | Yes | Yes | Airline's own policy |
| Failed bank or UPI payment | Yes | Later | Later | Bank's own policy |
| Refund never arrived | Yes | Yes | Yes | Store's own policy |
| Missing or wrong food and grocery items | Yes (Zomato, Blinkit) | Policy | Policy | Policy |
| Double or unauthorised charge | Yes | Later | Later | Policy |
| Faulty product or warranty | Yes | Yes | Policy | Policy |
| Rental deposit | Later | Later | Later | Contract check only |
| Unpaid invoice | Contract | Contract | Contract | Contract |

"Everywhere else" is honest by design: Owed works worldwide, but quotes law only where we have a tested rule pack.

### How your daily apps fit

| App | Role in Owed |
|---|---|
| Gmail | Forward an email to your private case address. No inbox access needed |
| WhatsApp | Android: share a chat or photo to the installed app. iPhone: upload the export, because [Safari can't receive shares](https://openpwa.net/reference/manifest/share-target/) |
| Zomato, Blinkit | Companies you claim from, with their policies stored and dated |
| Files | Drag in PDFs and screenshots |
| ChatGPT, Claude | Later: an MCP server so your assistant can open a case for you |

### The parts every real product needs

| Part | What ships |
|---|---|
| First run | No form. The first screen asks for one document and ends with an answer |
| Guest mode | Try a real case without an account. Keep it by signing in |
| Settings | Language, country, notifications, backup, own model key, devices |
| Usage | A clear meter for daily model use. Limits are ready for paid plans, with no payments yet |
| Admin | Rule recheck queue, failed jobs, free-limit use, abuse reports. No access to case contents |
| Help | Short guides, changelog, status page, feedback button |
| Legal | Plain-language terms and privacy policy. "Not legal advice" shown where it matters |

## 3. Rules engine

This is the heart of the product. Language models read and write. **Code decides.**

### Design
- **Rules are data.** Each rule has an ID, a place, a start and end date, the facts it needs, a condition, an amount formula and an official source with an exact quote.
- **Three answers, not two.** Every condition returns yes, no or unknown. Unknown produces a question to the user, never a guess.
- **Dated.** The engine picks the version in force on the day of the event. Old cases keep their old law.
- **Proof tree.** Every result carries the full chain: rule, conditions, facts, document positions.
- **Money** is stored as whole minor units with a currency code. No floating point.
- **Time** keeps the original time zone. Deadlines use calendar or business days as the rule states, with holiday calendars.
- **Overlap.** When two rules cover one event, the engine shows both and blocks double claims.

```ts
// Still stuck? Count up to today. "today" is passed in, so tests can fix it.
const returnedOn = firstKnown("payment.reversedOn", "today");

export const upiTransferNotCredited = defineRule({
  id: "in.rbi.tat.upi-transfer",
  place: "IN",
  inForce: { from: "TO_CONFIRM", to: null },
  source: {
    publisher: "Reserve Bank of India",
    reference: "RBI/2019-20/67",
    url: "https://www.rbi.org.in/commonman/English/scripts/Notification.aspx?Id=3074",
    quote: "₹100/- per day if delay is beyond T + 1 day.",
  },
  needs: ["payment.rail", "payment.debitedOn", "payment.payeeCredited"],
  when: all(
    is("payment.rail", "UPI"),
    is("payment.payeeCredited", false),
    laterThan(returnedOn, addDays("payment.debitedOn", 1)),
  ),
  amount: ({ days }) => inr(100).times(days("payment.debitedOn", returnedOn) - 1),
});
```

Worked example: debited 1 December, reversed 9 December. The deadline was 2 December, so 7 days late, ₹700.

### Sources we have already checked

| Rule | What the official text says | Watch out for |
|---|---|---|
| [India, failed payments](https://www.rbi.org.in/commonman/English/scripts/Notification.aspx?Id=3074) (RBI/2019-20/67) | UPI and IMPS transfers: reversal by T+1. UPI to a merchant: T+5. ₹100 a day after that, paid "without waiting for a complaint". T is the calendar date | Check for later amendments |
| [US, flight refunds](https://www.law.cornell.edu/cfr/text/14/260.2) (14 CFR 260.2) | Significant change is 3 hours domestic, 6 hours international. Refund within 7 business days on credit cards, 20 calendar days otherwise | This is a refund if you decline to travel. It is not delay compensation |
| [EU, air passenger reform](https://data.consilium.europa.eu/doc/document/PE-39-2026-REV-2/en/pdf) | €250, €400 or €600 by distance. Applies 12 months after entry into force | Until then the current EC 261 rules apply. The [reported date](https://gaduin.com/blog/eu261-uk261-flight-delay-compensation) is 23 October 2027, **to confirm** |

### Sources to check before coding
- **India, digital fraud:** [new RBI liability directions](https://www.medianama.com/2026/06/223-rbi-final-amendment-directions-limiting-customer-liability-digital-transactions-effect-2027/) start 1 January 2027. Earlier payments follow the older rules.
- **India, online shopping:** [E-Commerce (Amendment) Rules, 2026](https://taxguru.in/corporate-law/consumer-protection-commerce-amendment-rules-2026.html) start 1 January 2027.
- **India, flights:** [revised refund rules](https://www.scconline.com/blog/post/2026/02/27/dgca-new-airline-ticket-refund-rules-2026/) from 26 March 2026. Secondary sources disagree about agent bookings.
- **Zomato and Blinkit:** we have only third-party summaries. Capture their own terms pages.

### Keeping rules true
- A daily job fetches each source and compares it with the stored copy. If it changed, the rule is marked "being rechecked" in the app.
- A rule can't merge without its official link, exact quote, and at least six tests: clearly yes, clearly no, both sides of each boundary, and one missing fact.
- A public page lists every rule, its source and when it was last checked.

## 4. Reading documents

1. **PDF with text:** read with pdf.js in a worker, keeping the position of every word.
2. **Photo or scan:** straighten, then run PaddleOCR in the browser. It [beat Tesseract](https://www.koncile.ai/en/ressources/paddleocr-analyse-avantages-alternatives-open-source) in the comparisons we found.
3. **Hindi scans:** open OCR models are weak here ([at least 22.6% character error](https://voiceping.net/en/blog/research-multilingual-ocr-gpu-benchmark-2026/) in one benchmark). We offer a cloud vision model instead, and ask first.
4. **Remove personal details** in the browser (card, account, ID, phone) before any text goes to a model.
5. **Pull out facts** with a strict schema. Each fact must name the word positions it came from. Code rejects any fact whose text is not at that position.
6. **User confirms** the few facts that decide the case.

Document text is always treated as data. Instructions hidden in a document are ignored, and the model that reads documents has no tools.

## 5. Agents

| Role | Job | Can it act? | Check on its work |
|---|---|---|---|
| Reader | Turns documents into facts | No | Positions verified by code |
| Investigator | Picks the next question or missing proof | Reads case only | Limited to facts the rules need |
| Writer | Drafts the claim | No | Every quote must match a stored source |
| Critic | Tries to break the claim | No | Must cite the fact or rule it attacks |
| Company simulator | Plays the other side in practice | No | Uses a different model from the writer |
| Reply checker | Labels the company's answer | No | Every label needs a quote from both sides |

**Case states:** `collecting → checking → nothing owed | needs info | ready → practising → approved → sent → waiting → replied → settled | disputed → escalated → closed`

The state machine is plain TypeScript with an allowed-transition table. Models propose, the machine decides. "Whose turn" is calculated from the state.

### Finding the right policy
- Laws and company policies are split by clause and stored with source, date and place.
- Search combines Postgres full-text with vector search (pgvector), merged by rank, filtered by place and date first.
- A small graph links company, policy, rule, case type, regulator and outcome. Recursive SQL answers questions like "who regulates this company, and what worked before?"

### Model routing on free tiers

| Provider | Free allowance | Used for | Privacy |
|---|---|---|---|
| [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) | 10,000 Neurons a day | Default for facts, writing, embeddings | [Doesn't train on or keep content](https://developers.cloudflare.com/workers-ai/platform/data-usage/) by default |
| [Groq](https://console.groq.com/docs/rate-limits) | 100 requests and 200,000 tokens a day per model | Hard drafts, critic, Hindi vision, voice | [Zero retention can be switched on](https://console.groq.com/docs/your-data) |
| Gemini | Set per project | Synthetic test data only | Free use may improve Google products outside Europe, so no user data |
| User's own key | Their limits | Heavy users | Stored encrypted |

**What that buys:** a typical call is 2,000 tokens in and 500 out.
- **Workers AI:** about 25 Neurons a call on Qwen3-30B. Takeback shares the same daily allowance, so Owed is capped at 7,500 Neurons, about 300 calls.
- **Groq:** the 200,000-token cap is reached before the 100-request cap, so about 80 calls on each of three models, or 240.
- **Total:** about 540 calls. At roughly 10 calls per full case, that is **about 50 complete cases a day** across all users.

Eligibility checks need no model, so they keep working when the quota runs out. The app says so clearly instead of failing.

## 6. Architecture

```mermaid
flowchart LR
  subgraph Device
    UI[Next.js app]
    OCR[OCR and PDF worker]
    CORE1[core: rules and case logic]
    OPFS[(Originals on device)]
  end
  subgraph Vercel
    API[Route handlers]
    CORE2[core]
    JOBS[Job endpoints]
  end
  UI --> OCR --> CORE1
  UI --> OPFS
  UI -->|facts, redacted text| API --> CORE2
  API --> PG[(Neon Postgres + pgvector)]
  API --> AI[Workers AI / Groq]
  MAIL[Resend inbound] -->|signed webhook| API
  Q[QStash] --> JOBS --> PG
  CRON[Daily cron] --> JOBS
  JOBS --> PUSH[Web Push + calendar feed]
```

The `core` package has no network, database or clock access. The same code runs in the browser demo, the server and the tests. That is why the demo can be real and predictable at once.

| Layer | Choice | Why | Rejected |
|---|---|---|---|
| App | Next.js 16.5, React 19.3, TypeScript 7 | Server rendering for the public pages, one deploy | Separate API service: more to host for no gain |
| Database | Neon Postgres | [1 GB and 100 compute hours free](https://neon.com/guides/neon-vs-supabase-free-plan), wakes by itself | Supabase: pauses after a quiet week until restored by hand |
| Queries | Drizzle | Typed SQL, readable migrations | Prisma: heavier, hides SQL |
| Sign-in | Better Auth with Google and passkeys, plus guest mode | Free. No email codes, because Resend [can't email strangers](https://agentisend.com/resend-without-a-domain) without a verified domain | Hosted auth: another dependency |
| Email in | Resend receiving address | [Works without a domain](https://resend.com/docs/dashboard/receiving/introduction) | Gmail access: [100-user cap](https://www.unipile.com/google-oauth-100-user-limit/) and a yearly security review |
| Delays | Database is the truth, QStash wakes us | [1,000 messages a day, up to 7 days ahead](https://upstash.com/pricing/qstash). Longer waits re-arm | Vercel cron alone: once a day only on Hobby |
| Files | On device. Optional encrypted backup to Vercel Blob | Hobby allows 2,000 uploads a month and [locks for 30 days](https://vercel.com/docs/vercel-blob/usage-and-pricing) if exceeded, so we stop at 1,500 | Uploading everything |
| Hosting | Vercel Hobby | Free, 300-second functions | Paid hosts |

**Hobby is for non-commercial use.** The app stays free with no payments until it moves to a paid plan.

### API

| Route | Purpose |
|---|---|
| `POST /api/cases` | Start a case |
| `PUT /api/cases/:id/facts` | Save or correct facts |
| `POST /api/cases/:id/check` | Run the rules, return the proof tree |
| `POST /api/cases/:id/draft` | Stream a letter |
| `POST /api/cases/:id/practice` | One practice turn |
| `POST /api/cases/:id/replies` | Add and check a company reply |
| `POST /api/cases/:id/sent` | Record that the user sent it, start the clock |
| `POST /api/inbound/email` | Signed Resend webhook |
| `POST /api/jobs/run` | Signed QStash call that runs due jobs |
| `GET /api/cron/daily` | Safety sweep for missed jobs, plus source checks |
| `GET /api/calendar/:token` | Deadlines as a calendar feed |
| `GET /api/export`, `DELETE /api/account` | Your data |

- Every write carries a unique key, so a repeated request never acts twice.
- Every input is checked against a schema. Errors share one format: a code, a plain message, and what to do next.
- Limits apply per user, per guest and per network address.
- Jobs are claimed with `FOR UPDATE SKIP LOCKED`, retried with growing delays, and parked for review after five failures.

## 7. Data model

| Table | Holds | Notes |
|---|---|---|
| `users`, `sessions`, `passkeys` | Accounts | Better Auth |
| `cases` | Type, place, state, amount, currency, company | State changes only through the machine |
| `documents` | Name, type, hash, where it is stored | Original stays on device by default |
| `facts` | Key, typed value, source, confidence, confirmed by | Corrections add a row, never overwrite |
| `spans` | Page, box and text for a fact | Drives the highlights |
| `rules`, `rule_versions` | Published copy of the rule packs | The repo is the source of truth |
| `sources`, `source_checks` | Official pages, stored text, hash, last check | |
| `decisions` | Result and full proof tree | Never edited |
| `drafts`, `citations` | Letters and their quotes | |
| `messages` | Sent and received | Body encrypted |
| `practice_runs` | Turns, weak points | |
| `deadlines`, `jobs`, `outbox` | What happens next | Unique key per job prevents repeats |
| `companies`, `edges` | Company graph | |
| `outcomes` | Anonymous results | No user ID stored |
| `audit_log`, `llm_calls` | Who saw what, and model cost | |

- **Isolation:** Postgres row-level security on every user table, plus a test that tries to read another user's data through every endpoint.
- **Encryption:** each user has a data key, itself encrypted by a master key held in the host's secrets.
- **Deletion:** removes rows, blobs and jobs, then a check searches for leftovers.

## 8. Security, privacy and safety

| Threat | Defence |
|---|---|
| Instructions hidden in a document or reply | Reader has no tools. Output must fit a schema and match text positions |
| Wrong legal claim | Code decides. Exact quotes only. "Not sure" is a normal answer |
| Rule out of date | Dated versions, daily source check, visible last-checked date |
| Reading someone else's case | Row-level security, unguessable IDs, automated cross-user tests |
| Forged inbound email | Signed webhook, secret address per user, sender shown, never auto-acted on |
| Server tricked into fetching private addresses | Fetch only allow-listed official sources |
| Using Owed to harass or lie | One active claim per event, no edits to evidence, honest-facts reminder before sending |
| Leaked keys | Secret scanning on every commit, separate keys per environment |

## 9. Learning and research

All of this is measured against simple baselines. We ship a model only if it wins.

1. **Case type classifier.** Multilingual embeddings plus a small trained layer, against a prompted model. Cheap enough to run on every document.
2. **Fine-tuned reply checker.** LoRA on a small open model, trained on this Mac. Compared with the prompted version. Published whether or not it wins. Free hosting can't serve it, so production uses the best option that fits.
3. **Next step policy.** When to wait, nudge, add proof or escalate. A contextual bandit trained in simulation, tested offline. Plain rules stay the default until real outcomes exist.
4. **Real complaint data.** The US CFPB database holds [about 19.5 million complaints](https://whoiscomplaining.com/) with company outcomes. We analyse it with DuckDB and SQL to study what leads to relief. It covers US finance only, and only about 0.5% of recent cases got money back, so we treat it as research.

## 10. Benchmark: OwedBench

No existing benchmark we found tests a consumer's agent against a company's agent over refunds.

**Part A, 240 cases.** 160 with a valid claim, 80 with nothing owed or not enough proof. Documents are synthetic and labelled that way.
- Labels come from official texts and regulators' worked examples, not from our engine.
- Labels are re-done blind a week later. Disagreements are published.

**Part B, 200 company replies** labelled as accepted, partial, asking for information, dodging, contradicting policy, or inventing policy.

**Part C, agent against agent.** Five company styles: honest, slow, deflecting, inventing policy, falsely confirming payment.

| Measure | Gate to release (**target**) |
|---|---|
| Claims made when nothing is owed | 1% or less, and zero on the regulator examples |
| Amount exactly right | 98% or more |
| Quotes that match their source exactly | 100%, enforced by code |
| Asks for the right missing fact | 95% or more |
| Invented policies caught | 90% or more, with 90% precision |
| False statements by our own agent | Zero |

**Compared with:** a model alone, a model with search, and our full system. Results, failures and costs go on a public quality page.

## 11. Design

### The idea: baggage reclaim
Watching the belt for something that belongs to you is a feeling most travellers know. Airport signs also have to work for people in every language: huge type, one strong colour, clear arrows, no decoration.

**Line:** "What's yours comes back around."

- **Each case is an item on the belt** with a real tag: company, amount, status.
- **Three belts:** your turn, their turn, back with you.
- **The home page hero is the product.** Drop a file or pick a sample. It lands on the moving belt, passes the scanner, and comes out tagged with what you're owed and why.

### Colour, type and shape

| Token | Value | Meaning |
|---|---|---|
| Signal | `#FFCB05` | Home page ground. In the app, only "your turn" |
| Ink | `#14161A` | Text and signs |
| Cloud | `#F3F5F7` | App ground |
| Apron | `#C9D0D6` | Lines and quiet surfaces |
| Cobalt | `#0B4DA2` | "Their turn" and links |
| Returned | `#0A7A4B` | "Back with you" |

- Status always has a word and a symbol as well as colour.
- **Type:** Anek Latin and Anek Devanagari. Open licence, one family across scripts, and a [width range of 75 to 125](https://github.com/google/fonts/tree/main/ofl/aneklatin), so signs can go wide and tags narrow. B612 Mono for tag codes, **to confirm** on a type test page.
- **Symbols:** our own set of about 28 airport-style pictograms on one grid.
- **Dark mode:** the night terminal. Designed separately, not inverted.

### Screens

| Screen | Purpose | Key detail |
|---|---|---|
| Home | Understand and try in 10 seconds | Working belt, then demo, rules, quality numbers |
| The hall | See everything you're owed | Three belts as simple lists. Total at the top |
| Add | Start a case in under a minute | One drop area, camera first on phones |
| Case | Work one claim | Timeline, claim, and evidence side by side. Tabs on phones |
| What if | Understand the rule | Sliders on the facts that matter |
| Practice | Prepare | Conversation with weak points marked beside it |
| Letter | Edit and send | Quotes are tappable chips |
| Reply | Check their answer | Their words left, the real policy right |
| Rules | Trust | Every rule, source and last check |
| Quality | Proof | Live benchmark results, including failures |

### Four moments worth remembering
1. **The scan.** A bar of light crosses the document. Facts lift off the page and settle on the tag, each with a line back to its source.
2. **The flip.** Drag the arrival time across the three-hour line and the claim appears or disappears.
3. **The sign change.** "Your turn" turns over to "Their turn" when you send.
4. **The return.** When money arrives, the item comes round the belt and the total counts up.

### Libraries, picked per job

| Job | Choice | Why this one | Rejected |
|---|---|---|---|
| Buttons, dates, menus, dialogs | React Aria Components 1.23 | Strongest on accessibility and on dates, numbers and languages | Radix, Base UI: good, but weaker on international input |
| Styling | Tailwind 4 with our own tokens | Fast, no default look | Stock component themes |
| Interface motion | Motion 15 | Layout changes and springs that can be interrupted | GSAP: heavier for this, and [not MIT](https://motion.dev/docs/gsap-vs-motion) |
| Page changes | Browser View Transitions through React | Native, tiny | Custom router animation |
| Scroll story | CSS scroll-driven animation | Runs off the main thread | Scroll-hijacking libraries |
| Belt and items | React Three Fiber 9, drei 10 | Real 3D the visitor can touch | Spline or video: not interactive with real data |
| Documents | react-pdf 11 plus our highlight layer | We need boxes at exact positions, nothing more | Paid PDF kits |
| Evidence board | React Flow 13 | Real components as nodes, MIT | Canvas graph tools: poor accessibility |
| Drag and drop | Pragmatic drag and drop 4 | Actively maintained. Every drag has a button too | dnd-kit: sources disagree on its upkeep |
| Letter editor | Plate 53 | Suggestions and comments are free | Tiptap: comments need a paid plan |
| Amounts | NumberFlow | Digits roll clearly and stay readable | Hand-made counters |
| Charts | SVG with d3-scale | Few, simple, matched to our signs | Chart kits with a default look |

### Motion rules
- Interface motion stays under 300 ms and can be interrupted. Only the four moments run longer.
- Nothing animates on keyboard actions.
- With reduced motion on, movement becomes a fade and the belt becomes a still image with the same controls.

### 3D budget (**target**)
- Loads only after the page is usable, behind a still image.
- Under 250 KB of script and 1.5 MB of models. Under 60 draw calls.
- Pixel ratio capped at 2, or 1.5 on phones. Pauses off screen.
- 60 frames a second on a laptop, 30 or better on a mid-range phone.

### Never
Cream with a serif, purple gradients, glass panels, three matching cards, emoji as icons, fake logos, fake reviews, or numbers we haven't measured.

### Quality floor
WCAG 2.2 AA. Works at 320 px wide. English and Hindi at launch, with layouts ready for right-to-left. Largest paint under 2.0 s on a mid-range phone (**target**).

## 12. Home page and demo

The home page has two clear doors: **Try it now** (no account) and **Open Owed** (the real app).

The demo runs the real `core` engine in the browser with sample documents and scripted model output. It always gives the same result, works offline, and is labelled as sample data.

| Sample | Shows |
|---|---|
| Flight to Paris, 3h10 late | Scan, EU rule, what-if slider, letter |
| UPI payment stuck for 8 days | Calculated daily compensation, calendar logic |
| Missing items in a food order | Company policy, WhatsApp chat as proof, reply that dodges |
| Refund promised, never arrived | Evidence board, follow-up, time jump of 14 days |
| Unpaid freelance invoice | Invoice, reminders, PayPal sandbox view |
| **Nothing owed** | It says no, and explains why |

| Feature | Where to try it |
|---|---|
| 1 to 4 | Drop or pick a sample, watch the scan |
| 5 | Slider on the flight case |
| 6 | Drag proof onto the timeline in the refund case |
| 7, 9 | Edit the letter, tap quotes, "send" to a mock mailbox |
| 8 | Practise against any of five company styles |
| 10 | Open the reply in the food order case |
| 11, 12 | "Jump forward 14 days" control |
| 13, 14 | Invoice and statement samples |
| 15, 16 | Sample results by company, export and delete buttons |

A checklist in the corner shows which features the visitor has tried.

## 13. Repository

```
owed/
├── apps/web/                 Next.js app
│   ├── app/(site)/           home, demo, rules, quality
│   ├── app/(app)/            signed-in product
│   ├── app/api/              route handlers
│   ├── features/             one folder per feature: UI, hooks, tests
│   └── scene/                3D belt, loaded on demand
├── packages/
│   ├── core/                 case machine, rules engine, money, dates
│   ├── rules/                in/, eu/, us/, policies/ with tests beside each rule
│   ├── ai/                   providers, routing, prompts, schemas, recorded replies
│   ├── db/                   schema, migrations, row-level security
│   └── ui/                   tokens, components, pictograms
├── evals/                    OwedBench data, runners, reports
├── ml/                       Python (uv): training, CFPB analysis
├── e2e/                      Playwright
├── docs/                     plan, architecture, decisions, runbooks
└── .github/workflows/
```

**Code standards:** strict TypeScript, Biome for linting and formatting, schema checks at every boundary, no `any`, small files grouped by feature, comments that explain why. Conventional commit messages. Short decision records for choices that are hard to reverse.

**README:** a looping capture of the real belt, one sentence, two links (demo and app), the product in six pictures, the architecture diagram, the latest benchmark table with its failures, a quick start that works with one command, and a guide to adding a rule pack.

## 14. Testing

| Kind | Tool | Covers |
|---|---|---|
| Unit | Vitest | Rules, money, dates, state machine |
| Property | fast-check | Adding a fact never turns a proven yes into an unexplained no. Amounts never go negative. Any order of facts gives the same answer |
| Mutation | Stryker | Rules engine. **Target** 85% |
| Database | PGlite in CI, a Neon branch before release | Migrations, isolation, deletion |
| Contract | Recorded replies, plus a nightly live check | Resend, QStash, model providers, PayPal sandbox |
| Model quality | Our eval runner | Recorded replies on each change, live runs nightly within quota |
| End to end | Playwright on Chromium, Safari engine and phone sizes | Every feature, both doors |
| Accessibility | axe plus a keyboard-only run | Every screen |
| Visual | Playwright screenshots | Every screen, light, dark, English, Hindi |
| Speed | Lighthouse with budgets | Home, demo, case |
| Load | k6 **on this Mac only** | [Vercel forbids](https://vercel.com/docs/limits/fair-use-guidelines) unapproved load tests |
| Security | Semgrep, gitleaks, dependency scan, injection set | Every change |

**After each production deploy:** a smoke test runs the full demo and one real case with a test account on the live link. If it fails, we roll back.

## 15. Environments and delivery

- **Local:** one command starts the app with PGlite, a fake mailbox and recorded model replies. No keys and no Docker needed.
- **Preview:** each branch gets a link with its own database branch.
- **Production:** `main` only, after all checks pass. Migrations run forwards only and stay compatible with the previous version.
- **CI order:** types and lint, unit and property tests, database tests, build, end to end, evals, security.

**Watching it run:** structured logs without personal data, a trace per case (documents, rules, model calls, jobs), model cost per case, error tracking and a public status page. Alerts at 70% of any free limit.

## 16. Build order

Each phase ends with something working. We don't start the next one until its gate passes.

| Phase | Build | Gate |
|---|---|---|
| **0. Foundation** | Repo, CI, empty deploy, tokens, type and colour test page, first hero sketch | Live link. You approve the look |
| **1. Rules** | Engine, India payments, EU and US flights | Every regulator example passes. Mutation target met |
| **2. Reading** | PDF, OCR, redaction, facts with positions | 30 sample documents read, all facts traceable |
| **3. Home and demo** | Belt, scan, six samples, what-if | A stranger finishes the demo without help |
| **4. The app** | Sign-in, hall, case, evidence, letter, send | One real case goes from photo to sent |
| **5. Both sides** | Practice, critic, reply checker, eval runner | Parts A and B gates met |
| **6. Follow-up** | Deadlines, push, calendar feed, forward address | A 45-day case passes in simulated time |
| **7. Breadth** | Remaining packs, unpaid work, subscriptions, PayPal sandbox, Hindi | Every row in the feature table is done |
| **8. Research** | OwedBench part C, CFPB study, fine-tune, next-step policy | Results published, good or bad |
| **9. Launch** | Accessibility, security, speed, production tests, README, video | Every check green on the live link |

### Accounts and keys needed

All free. Phase 1 needs none.

| Needed by | What |
|---|---|
| Phase 0 | Vercel account for the live link |
| Phase 2 | Cloudflare account for Workers AI, and a Groq key |
| Phase 4 | Neon sign-in, and a Google sign-in client |
| Phase 6 | Resend and Upstash accounts |
| Phase 7 | PayPal developer app (sandbox) |

Keys live in the host's secret store and in a local file that git ignores. Never in the repo.

## 17. Free limits and what breaks first

| Resource | Limit | First sign of trouble | Response |
|---|---|---|---|
| Model calls | About 540 a day | Slow drafts in the evening | Queue, then own key, then paid |
| Inbound email | [100 a day](https://github.com/ecarlste/get-a-job-dude/issues/17), shared with sending | Forwarding delays | Ask for upload instead |
| Database compute | 100 hours a month at the smallest size counts as 400 active hours | Month-end pause | No polling, batch jobs |
| File backup | 1,500 uploads, our own cap | Backup turned off | Originals stay on device anyway |
| Vercel CPU | [4 hours a month](https://vercel.com/docs/limits/fair-use-guidelines) | Paused project | Heavy work runs in the browser |

**Best paid upgrade:** a domain, usually around $10 a year. It unlocks email sign-in, reminders and sending on the user's behalf.

## 18. Risks

| Risk | Plan |
|---|---|
| A wrong claim hurts someone's credibility | Hard gate on false claims. Clear "not sure". Visible sources |
| Our labels favour our own engine | Regulator examples, blind relabelling, published disagreements |
| Rules take longer than code | Launch with fewer packs, each complete |
| 3D slows cheap phones | Still image first. The page works fully without it |
| Free model limits shrink again | Any provider can be swapped. The core needs none |
| Few real users | Demo needs no account. Ask 10 people for one real case each |

**Stop and rethink if** the rules engine can't beat a plain model with search on Part A.

## 19. Later
Domain and sending on your behalf, phone-call coach, MCP server for assistants, community rule packs, Android and iPhone wrappers, group claims for people with the same problem.

## 20. Open decisions

1. **Name.** At least three products called Owed already help people claim money, including [one web app](https://www.claimowedmoney.com/blog/best-class-action-settlement-apps) and [two](https://play.google.com/store/apps/details?id=com.owedapp.android&hl=en_GB) [Android apps](https://play.google.com/store/apps/details?id=one.bramley.owed). Fine while private. Decide before going public. The name lives in one config file.
2. **Licence when opened:** Apache 2.0 for widest use, or AGPL to stop closed copies.
3. **Domain:** buy one or stay on the free address.
