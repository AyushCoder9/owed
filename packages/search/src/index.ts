import { type Db, schema } from "@owed/db";
import { sql } from "drizzle-orm";
import { type Clause, clauses, versionOf } from "./clauses";
import { embedder } from "./embed";
import { edges } from "./graph";
import { inLegalWords } from "./words";

export { type Clause, clauses, sources, split } from "./clauses";
export { Embedder, embedder } from "./embed";
export { aboutCompany, around, edges } from "./graph";

/** Writes the index when the official texts or rules have changed. Safe to call from many servers at once. */
export async function ensureIndex(db: Db): Promise<boolean> {
  const rows = clauses(),
    links = edges(),
    version = versionOf([rows, links]);
  const s = schema.indexState;
  const [now] = await db.select().from(s);
  if (now?.version === version) return false;
  const e = embedder();
  const ready = rows.map((r) => ({ ...r, meaning: e.embed(`${r.topic}. ${r.text}`) }));
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(4711)`);
    await tx.delete(schema.clauses);
    await tx.delete(schema.edges);
    for (let i = 0; i < ready.length; i += 100) await tx.insert(schema.clauses).values(ready.slice(i, i + 100));
    await tx.insert(schema.edges).values(links);
    await tx.insert(s).values({ id: "law", version }).onConflictDoUpdate({ target: s.id, set: { version } });
  });
  return true;
}

export type Hit = Omit<Clause, "copy"> & { score: number };
export type Ask = {
  q: string;
  place?: Clause["place"];
  on?: string;
  limit?: number;
  by?: "both" | "words" | "meaning";
};

/**
 * Finds the clauses that best answer a question. Place and date narrow the list first.
 * One ranking counts shared words and one compares meaning. A clause scores by its place in each, so
 * neither scale has to be tuned against the other.
 */
export async function search(db: Db, { q, place, on, limit = 6, by = "both" }: Ask): Promise<Hit[]> {
  const asked = inLegalWords(q);
  const meaning = JSON.stringify(embedder().embed(asked));
  const day = on ?? new Date().toISOString().slice(0, 10);
  const k = 20;
  const res = (await db.execute(sql`
    with pool as (
      select * from clauses
      where in_force_from <= ${day}::date and (in_force_to is null or in_force_to > ${day}::date)
        and (${place ?? null}::text is null or place = ${place ?? null}::text)
    ),
    -- Rare words say more than common ones, so each word counts by how few clauses hold it.
    asked as (
      select t.w, ln(1 + (select count(*) from pool)::float / (1 + count(p.id))) as weight
      from unnest(tsvector_to_array(to_tsvector('english', ${asked}))) t(w)
      left join pool p on p.words @@ quote_literal(t.w)::tsquery
      group by t.w
    ),
    scored as (
      select p.id, sum(a.weight) / (1 + ln(1 + length(p.text) / 400.0)) as s
      from pool p join asked a on p.words @@ quote_literal(a.w)::tsquery
      group by p.id, p.text
    ),
    words as (select id, row_number() over (order by s desc, id) as r from scored order by r limit 40),
    near as (
      select id, row_number() over (order by meaning <=> ${meaning}::vector, id) as r from pool limit 40
    )
    select p.id, p.place, p.in_force_from::text as "from", p.in_force_to::text as "to", p.publisher, p.title, p.spot, p.url, p.text,
      (coalesce(${by === "meaning" ? 0 : 1}::float / (${k} + words.r), 0) + coalesce(${by === "words" ? 0 : 1}::float / (${k} + near.r), 0))::float as score
    from pool p left join words using (id) left join near using (id)
    where (${by !== "meaning"} and words.id is not null) or (${by !== "words"} and near.id is not null)
    order by score desc, p.id limit ${limit}`)) as unknown as { rows: Hit[] };
  return res.rows;
}
