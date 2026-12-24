<div align="center">

# Owed

### What's yours comes back around.

Companies have AI answering you. **Owed is the AI on your side.**

[**Try the demo**](https://owed-eta.vercel.app) · [**Open the app**](https://owed-eta.vercel.app/app) · [How good is it?](https://owed-eta.vercel.app/quality) · [Every rule](https://owed-eta.vercel.app/rules)

[![CI](https://github.com/AyushCoder9/owed/actions/workflows/ci.yml/badge.svg)](https://github.com/AyushCoder9/owed/actions/workflows/ci.yml)
[![Live check](https://github.com/AyushCoder9/owed/actions/workflows/live.yml/badge.svg)](https://github.com/AyushCoder9/owed/actions/workflows/live.yml)

![Cases going round a baggage belt on the Owed home page](docs/images/belt.gif)

</div>

Add a receipt, an email or a photo. Owed works out whether a company owes you money, shows the exact rule that says so, writes the claim, and keeps track until it's settled.

No account needed. Your files stay on your device.

## AI reads and writes. Code decides.

A language model may help read a messy document or polish a sentence. It never decides whether you are owed something, or how much. That comes from dated rules, written as data, each tied to an exact quote from the official text.

When a fact is missing, Owed asks for it. When nothing is owed, it says so.

## See it work

| | |
|---|---|
| ![A case with the document beside its facts](docs/images/answer.png) | **Answer.** Every fact links to the words it came from. Change one and the rule is checked again. |
| ![A timeline showing what still needs proof](docs/images/proof.png) | **Proof.** See what rests only on your word, and how to back it up. |
| ![A practice conversation with a company](docs/images/practise.png) | **Practise.** Five kinds of company push back before the real one does. One makes up policy. |
| ![A claim letter with quoted law](docs/images/letter.png) | **Letter.** In English or Hindi. Quotes can't be edited, and amounts must match your facts. You send it yourself. |
| ![A company reply with flagged sentences](docs/images/reply.png) | **Reply.** Paste their answer. Owed flags dodges, contradictions and invented policy, with the real text beside it. |
| ![A search over official texts](docs/images/search.png) | **Search the law.** Ask in your own words and get the paragraph that answers, from the official text. |

It also tracks deadlines, sends reminders, feeds your calendar, reads voice notes and forwarded email, finds subscriptions in a statement, and exports or erases everything on request.

**Covered today:** late and cancelled flights, failed UPI and bank payments, card fraud, refunds, missing food and groceries, faulty products, deposits and unpaid invoices. Law is checked for India, the EU and the US. Elsewhere, Owed holds a company to what it promised in writing.

## How good is it?

Measured by [OwedBench](evals), which runs on every change. The [quality page](https://owed-eta.vercel.app/quality) shows the latest run, mistakes included.

| Check | Result |
|---|---|
| Claimed money when nothing was owed | 0 of 102 |
| Amount exactly right | 130 of 130 |
| Company replies it had never seen | 36 right, 4 wrong, 16 "not sure" |
| Mutation score of the rules engine | 95.5% |
| Accessibility check, light and dark | No problems found |

The cases are invented and tidier than real life, and one person wrote the cases and the checker. Read these as "the rules are coded correctly", not "right every time for you". The experiments, including the ones that didn't ship, are in [research](docs/research.md).

## How it works

```mermaid
flowchart LR
  subgraph Browser
    FILE[Photo, PDF, email, chat] --> READ[Reader worker]
    READ --> MASK[Mask personal details]
    MASK --> CORE1[core: rules and case logic]
    CORE1 --- SMALL[Small trained models]
  end
  subgraph Vercel
    API[Route handlers] --> CORE2[core: same code]
    API --> SEARCH[Law search]
  end
  MASK -->|text and facts| API
  API --> DB[(Postgres + pgvector, encrypted per user)]
  API -.optional.-> AI[Hosted model]
  Q[QStash and daily cron] --> API
  API --> PUSH[Alerts and calendar]
```

- **`core` is pure.** No network, database or clock. The same code runs in the demo, the server and the tests, so the demo is the real engine.
- **Files stay on the device.** PaddleOCR and pdf.js run in the browser. Only masked text is sent, unless you choose otherwise.
- **Three answers, not two.** Every condition is yes, no or unknown, and unknown becomes a question.
- **Law has dates.** India's fraud rules change on 1 January 2027 and the EU's flight rules on 23 October 2027. Both versions are in, and the day of the event picks one.
- **One user can't reach another.** Postgres row-level security, plus encryption bound to the account.
- **It works without a hosted model.** Letters, checks, practice and search don't need one.

More in [architecture](docs/architecture.md) and the [decision records](docs/decisions).

**Built with** Next.js 16, React 19, TypeScript, Postgres with pgvector, Drizzle, Better Auth, React Aria, React Three Fiber, PaddleOCR, Vitest and Playwright.

## Run it

You need Node 24 and pnpm. No keys, no Docker.

```sh
git clone https://github.com/AyushCoder9/owed.git && cd owed
pnpm install && pnpm dev
```

Open http://localhost:3000. Data goes into an in-process Postgres under `apps/web/.data`. [`.env.example`](.env.example) lists what each optional key switches on.

| Command | What it does |
|---|---|
| `pnpm test` | Unit, property, database, search and benchmark tests |
| `pnpm build && pnpm e2e` | Browser tests on Chrome, a phone size and Safari's engine |
| `pnpm bench` | Runs OwedBench and saves the report |
| `pnpm mutation` | Mutation tests on the engine |
| `pnpm lint` | Lint and format check |

Every push also gets a security scan, a speed budget, a check that 30 documents are read correctly, and a picture comparison of the main screens. Then the same browser tests run against the live site.

## Layout

```
apps/web          Next.js app: demo, app and API
packages/core     Rules engine, case machine, readers, money and dates
packages/rules    Rule packs, with stored copies of every source
packages/search   Search over the official texts, and the company graph
packages/ai       Letters, practice, reply checker, trained and hosted models
packages/db       Schema, migrations, encryption, isolation
packages/samples  The demo's six invented cases
evals             OwedBench
ml                Training and experiments, in Python
e2e               Browser tests
load              Load test for your own machine
```

## Add a rule

See [adding a rule](docs/adding-a-rule.md). A rule can't be merged without its official link, an exact quote that matches the stored copy, and at least six tests, including both sides of every limit.

## Not legal advice

Owed gives information. It isn't a law firm, never holds money, and never asks for card numbers.
