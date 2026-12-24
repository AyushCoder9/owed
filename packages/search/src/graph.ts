import type { CaseType } from "@owed/core";
import { type Db, sharedOutcomes } from "@owed/db";
import { COMPANIES, POLICIES, RULES, regulatorFor } from "@owed/rules";
import { sql } from "drizzle-orm";

export type Edge = { from: string; kind: string; to: string; label: string | null };
const slug = (s: string) => s.trim().toLowerCase();

/** What our rule files already say, written as links. */
export function edges(): Edge[] {
  const out = new Map<string, Edge>();
  const add = (from: string, kind: string, to: string, label: string | null = null) =>
    out.set(`${from}|${kind}|${to}`, { from, kind, to, label });
  for (const p of POLICIES) {
    const company = `company:${slug(p.company)}`;
    add(company, "states", `policy:${p.id}`, p.clause);
  }
  for (const c of COMPANIES)
    for (const pack of c.packs)
      for (const type of c.types) add(`company:${slug(c.name)}`, "deals-in", `case:${type}@${pack}`, c.name);
  for (const r of RULES) {
    const pack = r.id.split(".")[0]!;
    for (const type of r.types as CaseType[]) {
      add(`case:${type}@${pack}`, "covered-by", `rule:${r.id}`, r.title.en);
      const body = regulatorFor(type, r.id);
      if (body) add(`case:${type}@${pack}`, "goes-to", `regulator:${body.name}`, body.url);
    }
  }
  return [...out.values()];
}

export type Around = { node: string; kind: string; label: string | null; steps: number };
/** Walks outwards from a company or a kind of case, at most three links away. */
export async function around(db: Db, start: string): Promise<Around[]> {
  const res = (await db.execute(sql`
    with recursive walk(node, kind, label, steps, path) as (
      select ${start}::text, ''::text, null::text, 0, array[${start}::text]
      union all
      select e.to_node, e.kind, e.label, w.steps + 1, w.path || e.to_node
      from walk w join edges e on e.from_node = w.node
      where w.steps < 3 and not e.to_node = any(w.path)
    )
    select distinct on (node) node, kind, label, steps from walk where steps > 0 order by node, steps`)) as unknown as {
    rows: Around[];
  };
  return res.rows;
}

/** Who a company answers to, what it has promised, and how it treated others. */
export async function aboutCompany(db: Db, name: string) {
  const links = await around(db, `company:${slug(name)}`);
  const results = (await sharedOutcomes(db)).filter((o) => slug(o.company) === slug(name));
  const known = new Set(results.map((r) => r.type));
  const pick = (kind: string, prefix: string) =>
    links.filter((l) => l.kind === kind).map((l) => ({ id: l.node.slice(prefix.length), label: l.label ?? "" }));
  return {
    policies: pick("states", "policy:"),
    rules: pick("covered-by", "rule:"),
    regulators: pick("goes-to", "regulator:"),
    results,
    types: [...known],
  };
}
