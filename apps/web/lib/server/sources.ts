import "server-only";
import { createHash } from "node:crypto";
import { schema } from "@owed/db";
import { RULES } from "@owed/rules";
import { app } from "./app";

const flat = (s: string) =>
  s
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&rsquo;|&#8217;/g, "’")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .toLowerCase();

/** Every official page we rely on, with the quotes it must still contain. */
export const SOURCES = [
  ...Map.groupBy(
    RULES.filter((r) => r.source.copy),
    (r) => r.source.url,
  ),
].map(([url, rules]) => ({
  url,
  publisher: rules[0]!.source.publisher,
  quotes: [...new Set(rules.map((r) => r.source.quote))],
}));

/** Fetches only addresses from our own rule files, never one a user typed. */
export async function checkSources() {
  const { db } = await app();
  const t = schema.sourceChecks;
  const results = await Promise.all(
    SOURCES.map(async ({ url, quotes }) => {
      let status = "unreachable",
        hash: string | null = null;
      try {
        const res = await fetch(url, {
          signal: AbortSignal.timeout(15_000),
          headers: { "user-agent": "Mozilla/5.0 (compatible; rule-check)" },
        });
        const type = res.headers.get("content-type") ?? "";
        if (res.status === 200 && type.includes("html")) {
          const text = flat(await res.text());
          const found = quotes.filter((q) => text.includes(flat(q))).length;
          // Some official sites answer robots with an empty shell, which tells us nothing either way.
          status = found === quotes.length ? "same" : text.length < 3000 ? "unreachable" : "changed";
          hash = createHash("sha256").update(quotes.join("|")).digest("hex").slice(0, 16);
        } else if (res.status === 200) status = "file";
      } catch {
        /* Counted as unreachable. */
      }
      return { source: url, status, hash, checkedAt: new Date(), changedAt: status === "changed" ? new Date() : null };
    }),
  );
  for (const r of results)
    await db
      .insert(t)
      .values(r)
      .onConflictDoUpdate({
        target: t.source,
        set: {
          status: r.status,
          hash: r.hash,
          checkedAt: r.checkedAt,
          ...(r.changedAt ? { changedAt: r.changedAt } : {}),
        },
      });
  return results.map(({ source, status }) => ({ source, status }));
}
