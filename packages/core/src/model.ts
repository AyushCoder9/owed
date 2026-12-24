type Table = { scale: number; weights: string };
/** A small trained text model, built by ml/classify.py. `limit` is how sure it must be before we use its answer. */
export type TextModel = {
  labels: string[];
  limit: number;
  bias: number[];
  letters: Table;
  words: Table;
  /** The words that `words` has a row for, in order, with spaces between. */
  vocab: string;
};
const SLOTS = 1 << 12;
const bytes = new TextEncoder();

function slot(group: string): number {
  let h = 2166136261;
  for (const b of bytes.encode(group)) h = Math.imul(h ^ b, 16777619) >>> 0;
  return h % SLOTS;
}
const split = (text: string): string[] =>
  text
    .normalize("NFC")
    .toLowerCase()
    .replace(/\p{Nd}+/gu, "0")
    .match(/[^\s!-/:-@[-`{-~।“”‘’…–—]+|[?%]/gu) ?? [];
/** Letter groups inside words, whole words and word pairs. Must match `groups` in ml/classify.py. */
function groups(words: string[]): Set<string> {
  const out = new Set([...words.map((w) => `w:${w}`), ...words.slice(1).map((w, i) => `p:${words[i]} ${w}`)]);
  for (const w of words) {
    const chars = [...`<${w}>`];
    for (const n of [3, 4]) for (let i = 0; i + n <= chars.length; i++) out.add(chars.slice(i, i + n).join(""));
  }
  return out;
}

const opened = new WeakMap<Table, Int8Array>();
function open(t: Table): Int8Array {
  let w = opened.get(t);
  if (!w) {
    w = Int8Array.from(atob(t.weights), (c) => c.charCodeAt(0));
    opened.set(t, w);
  }
  return w;
}
const indexes = new Map<string, Map<string, number>>();
function index(vocab: string): Map<string, number> {
  let at = indexes.get(vocab);
  if (!at) {
    at = new Map(vocab.split(" ").map((w, i) => [w, i]));
    indexes.set(vocab, at);
  }
  return at;
}

/** The likeliest label and how sure the model is, from 0 to 1. */
export function guess(model: TextModel, text: string): { label: string; sure: number } {
  const places = index(model.vocab),
    words = split(text),
    slots = [...new Set([...groups(words)].map(slot))],
    known = words.flatMap((w) => places.get(w) ?? []),
    n = model.labels.length;
  const part = (t: Table, rows: number[], k: number) => {
    const w = open(t);
    let s = 0;
    for (const r of rows) s += w[r * n + k]!;
    return (s * t.scale) / (Math.sqrt(rows.length) || 1);
  };
  const score = model.bias.map((b, k) => b + part(model.letters, slots, k) + part(model.words, known, k));
  const top = Math.max(...score),
    sum = score.reduce((t, s) => t + Math.exp(s - top), 0);
  return { label: model.labels[score.indexOf(top)]!, sure: 1 / sum };
}
