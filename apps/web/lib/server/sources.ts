import "server-only";
import { createHash } from "node:crypto";
import { schema } from "@owed/db";
import { RULES } from "@owed/rules";
import { app } from "./app";

const NAMED: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  quot: '"',
  apos: "'",
  rsquo: "’",
  lsquo: "‘",
  ldquo: "“",
  rdquo: "”",
  ndash: "–",
  mdash: "—",
};
const flat = (s: string) =>
  s
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex: string, n: string) =>
      String.fromCodePoint(Number.parseInt(n, hex ? 16 : 10)),
    )
    .replace(/&([a-z]+);/gi, (all, name: string) => NAMED[name.toLowerCase()] ?? all)
    // Spacing differs between a page and a copy of it, and never changes the meaning.
    .replace(/\s+/g, "")
    .toLowerCase();

/** EUR-Lex turns robots away. The EU's Publications Office serves the same texts to programs. */
const CELEX: [RegExp, string][] = [
  [/62007CJ0402/, "62007CJ0402"],
  [/reg\/2026\/2202/, "32026R2202"],
  [/reg\/2004\/261/, "32004R0261"],
  [/dir\/2011\/83/, "32011L0083"],
  [/dir\/2019\/771/, "32019L0771"],
  [/dir\/2011\/7\//, "32011L0007"],
];
const readAt = (url: string) => {
  const celex = CELEX.find(([re]) => re.test(url))?.[1];
  return celex ? `http://publications.europa.eu/resource/celex/${celex}` : url;
};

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
        const res = await fetch(readAt(url), {
          signal: AbortSignal.timeout(15_000),
          headers: {
            "user-agent": "Mozilla/5.0 (compatible; rule-check)",
            accept: "application/xhtml+xml, text/html;q=0.9, */*;q=0.5",
            "accept-language": "eng, en;q=0.9",
          },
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
