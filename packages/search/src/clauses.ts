import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CASE_TYPES, type CaseType } from "@owed/core";
import { POLICIES, RULES } from "@owed/rules";

export type Clause = {
  id: string;
  copy: string;
  place: "IN" | "EU" | "US" | "company";
  from: string;
  to: string | null;
  publisher: string;
  title: string;
  /** Where in the document it sits, such as "Article 5, 1". */
  spot: string;
  url: string;
  text: string;
  /** What the whole document is about, since a single clause often doesn't say. */
  topic: string;
};
type Source = Omit<Clause, "id" | "spot" | "text">;
const PLACES = { in: "IN", eu: "EU", us: "US" } as const;

const about = (t: CaseType) => CASE_TYPES[t].en.toLowerCase();
/** Definitions no rule quotes, but which people ask about. */
const EXTRA: Source[] = [
  {
    copy: "us-14cfr260-2.txt",
    place: "US",
    from: "2024-06-25",
    to: null,
    publisher: "US Department of Transportation",
    title: "14 CFR 260.2",
    url: "https://www.law.cornell.edu/cfr/text/14/260.2",
    topic: "flight late or cancelled, baggage",
  },
  {
    copy: "us-16cfr435-1.txt",
    place: "US",
    from: "2014-12-08",
    to: null,
    publisher: "Federal Trade Commission",
    title: "16 CFR 435.1",
    url: "https://www.law.cornell.edu/cfr/text/16/435.1",
    topic: "refund that never arrived",
  },
];
/** One entry per stored document, dated by the rules that rest on it. */
export function sources(): Source[] {
  const out = new Map<string, Source>(EXTRA.map((s) => [s.copy, s]));
  for (const r of RULES) {
    const place = PLACES[r.id.split(".")[0] as keyof typeof PLACES];
    if (!r.source.copy || !place) continue;
    const old = out.get(r.source.copy);
    out.set(r.source.copy, {
      copy: r.source.copy,
      place,
      from: old && old.from < r.inForce.from ? old.from : r.inForce.from,
      to: old && (!old.to || (r.inForce.to && old.to > r.inForce.to)) ? old.to : r.inForce.to,
      publisher: r.source.publisher,
      // The rule names its own article. Here each piece carries the article it came from.
      title: old?.title ?? r.source.reference.replace(/,? (Articles?|paragraphs?|rules?) [\d(].*$/i, ""),
      url: r.source.url,
      topic: [...new Set([...(old?.topic.split(", ") ?? []), ...r.types.map(about)])].join(", "),
    });
  }
  for (const p of POLICIES)
    out.set(p.copy, {
      copy: p.copy,
      place: "company",
      from: p.from,
      to: null,
      publisher: p.company,
      title: "Terms of service",
      url: p.url,
      topic: "food order, missing or wrong items, refund",
    });
  return [...out.values()];
}

const HEAD = /^\s*(Article \d+[a-z]?|§\s*[\d.]+|Section \d+|Annex)\b/i;
const ITEM = /^\s*(\d{1,3}\.|\(\w{1,4}\)|[ivxl]+\.|[a-z]\.|—|-)\s/;
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Cuts a document at its own numbering, into pieces long enough to mean something and short enough to quote. */
export function split(text: string): { spot: string; text: string }[] {
  const out: { spot: string; text: string }[] = [];
  let head = "",
    item = "",
    spot = "",
    lines: string[] = [];
  const close = () => {
    const body = lines.join(" ").replace(/\s+/g, " ").trim();
    if (words(body) >= 8) out.push({ spot, text: body });
    lines = [];
  };
  for (const line of text.split("\n").slice(3)) {
    if (!line.trim()) continue;
    const h = line.match(HEAD)?.[1]?.trim(),
      i = line.match(ITEM)?.[1]?.replace(/[().]/g, "");
    const size = words(lines.join(" "));
    if (h || (i && size >= 45) || size >= 150) close();
    if (h) {
      head = h;
      item = "";
    }
    if (i && /\d/.test(i)) item = i;
    if (lines.length === 0) spot = [head, item].filter(Boolean).join(", ");
    lines.push(line.trim());
  }
  close();
  return out;
}

const folder = () => join(process.cwd(), "../../packages/rules/sources");
export const clauses = (): Clause[] =>
  sources().flatMap((s) =>
    split(readFileSync(join(folder(), s.copy), "utf8")).map((c, i) => ({
      ...s,
      ...c,
      id: `${s.copy.replace(".txt", "")}-${i}`,
    })),
  );
export const versionOf = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 16);
