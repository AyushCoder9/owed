/**
 * The same cases, three ways: a model alone, a model with our search, and Owed. Run by hand, because it uses a day's
 * free model calls. It saves each answer as it goes, so a second run carries on from the first.
 *
 *   GROQ_API_KEY=... pnpm --filter @owed/evals versus
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  apply,
  type Case,
  type FactKey,
  factDef,
  formatDay,
  formatMoney,
  type Money,
  newCase,
  type Value,
} from "@owed/core";
import { connect } from "@owed/db";
import { RULES } from "@owed/rules";
import { docFrom } from "@owed/samples";
import { ensureIndex, search } from "@owed/search";
import { z } from "zod";
import { type BenchCase, CASES } from "./cases";

const MODEL = process.env.GROQ_MODEL ?? "openai/gpt-oss-120b";
const key = process.env.GROQ_API_KEY;
if (!key) throw new Error("Set GROQ_API_KEY first");
// Every sixth case, so each kind is there in proportion and the run fits a free day.
const PICK = CASES.filter((_, i) => i % 6 === 2);
const LOG = new URL("../reports/versus-answers.json", import.meta.url);
type Said = { owed: boolean; amount: number | null; currency: string | null };
const done: Record<string, Said> = existsSync(LOG) ? JSON.parse(readFileSync(LOG, "utf8")) : {};

const show = (k: FactKey, v: Value): string => {
  const def = factDef(k);
  if (def.kind === "money") return formatMoney(v as Money);
  if (def.kind === "day") return formatDay(v as string);
  if (def.kind === "bool") return v ? "yes" : "no";
  if (def.kind === "choice") return def.options[v as string]?.en ?? String(v);
  if (def.kind === "airport") return (v as { city: string }).city;
  return def.kind === "minutes" ? `${v} minutes` : String(v);
};
/** Everything the person knows, so the model is never marked down for a question it couldn't ask. */
const told = (b: BenchCase) =>
  (Object.entries(b.truth) as [FactKey, Value][]).map(([k, v]) => `- ${factDef(k).label.en}: ${show(k, v)}`).join("\n");

const Answer = z.object({ owed: z.boolean(), amount: z.number().nullish(), currency: z.string().nullish() });
const ASK =
  'You help a consumer find out whether a company or bank owes them money today under the law that applies to their case, or under what was promised to them in writing. Work out the exact amount owed in total, if a sum is fixed by the rule or the facts. If nothing is owed, say so. Return one JSON object: {"reason": string, "owed": boolean, "amount": number or null, "currency": "INR" | "EUR" | "USD" | null}.';

async function ask(user: string): Promise<Said> {
  for (let tries = 0; tries < 8; tries++) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0,
        max_tokens: 3000,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: ASK },
          { role: "user", content: user },
        ],
      }),
    }).catch(() => null);
    if (res?.ok) {
      const text = ((await res.json()) as { choices: { message: { content: string } }[] }).choices[0]!.message.content;
      const got = Answer.safeParse(JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? "null"));
      if (got.success)
        return { owed: got.data.owed, amount: got.data.amount ?? null, currency: got.data.currency ?? null };
    }
    const wait = Number(res?.headers.get("retry-after") ?? 5);
    if (wait > 300) throw new Error("Today's free calls are used up. Run it again tomorrow to finish.");
    await new Promise((r) => setTimeout(r, (wait + 1) * 1000));
  }
  throw new Error("The model didn't answer");
}
function owed(b: BenchCase): Said {
  const ctx = { today: b.today, at: b.today, rules: RULES };
  let c: Case = apply(
    newCase(b.id, b.today),
    docFrom({ id: "d", name: "d", kind: "text", text: b.doc }, "", null),
    ctx,
  );
  if (c.type !== b.type) c = apply(c, { type: "set-type", caseType: b.type }, ctx);
  for (let i = 0; i < 20 && c.decision?.ask; i++)
    c = apply(c, { type: "set-fact", key: c.decision.ask, value: b.truth[c.decision.ask] ?? null }, ctx);
  const sum = c.decision?.total[0];
  return {
    owed: c.decision?.verdict === "owed",
    amount: sum ? sum.minor / 100 : null,
    currency: sum?.currency ?? null,
  };
}
const right = (b: BenchCase, s: Said) =>
  s.owed === b.want.owed &&
  (!b.want.owed ||
    !b.want.amount ||
    (s.amount !== null && Math.round(s.amount * 100) === b.want.amount.minor && s.currency === b.want.amount.currency));

const { db, close } = await connect(undefined);
await ensureIndex(db);
const keep = async (id: string, make: () => Promise<Said>) => {
  done[id] ??= await make();
  writeFileSync(LOG, `${JSON.stringify(done, null, 1)}\n`);
  return done[id]!;
};
const tally = {
  alone: { right: 0, falseClaims: 0 },
  search: { right: 0, falseClaims: 0 },
  owed: { right: 0, falseClaims: 0 },
};
for (const [n, b] of PICK.entries()) {
  const facts = `Today is ${formatDay(b.today)}.\n\nThe document:\n${b.doc}\n\nWhat the person says:\n${told(b)}`;
  const place = b.type === "flight" ? "EU" : ((b.truth.place as "IN" | "EU" | "US" | undefined) ?? "EU");
  const on = String(b.truth["charge.day"] ?? b.truth["flight.day"] ?? b.truth["payment.debitedOn"] ?? b.today);
  const said = {
    alone: await keep(`${MODEL} alone ${b.id}`, () => ask(facts)),
    search: await keep(`${MODEL} search ${b.id}`, async () => {
      const hits = await search(db, {
        q: `${b.doc.slice(0, 200)} ${factDef("place").label.en} ${b.type}`,
        place,
        on,
        limit: 5,
      });
      return ask(
        `${facts}\n\nOfficial texts found for this case:\n${hits.map((h) => `[${h.title} ${h.spot}] ${h.text}`).join("\n\n")}`,
      );
    }),
    owed: owed(b),
  };
  for (const k of ["alone", "search", "owed"] as const) {
    if (right(b, said[k])) tally[k].right++;
    if (!b.want.owed && said[k].owed) tally[k].falseClaims++;
  }
  process.stdout.write(`\r${n + 1} of ${PICK.length}`);
}
await close();
const report = {
  model: MODEL.split("/").at(-1)!,
  cases: PICK.length,
  nothingOwed: PICK.filter((b) => !b.want.owed).length,
  rows: tally,
};
writeFileSync(new URL("../reports/versus.json", import.meta.url), `${JSON.stringify(report, null, 2)}\n`);
console.log(`\n${JSON.stringify(report, null, 2)}`);
