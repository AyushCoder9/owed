import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Turns text into numbers so that similar meanings sit close together. It runs here, with no outside service.
 * The vectors are Minish Lab's potion-base-2M (MIT), made smaller by ml/export_embeddings.py.
 */
export class Embedder {
  private readonly ids = new Map<string, number>();
  private readonly vectors: Int8Array;
  private readonly scale: Float32Array;
  readonly size: number;
  constructor(dir: string) {
    const words = readFileSync(join(dir, "vocab.txt"), "utf8").split("\n");
    words.forEach((w, i) => {
      this.ids.set(w, i);
    });
    const raw = readFileSync(join(dir, "vectors.i8"));
    this.vectors = new Int8Array(raw.buffer, raw.byteOffset, raw.length);
    this.scale = new Float32Array(new Uint8Array(readFileSync(join(dir, "scale.f32"))).buffer);
    this.size = this.vectors.length / words.length;
  }
  /** Splits words into the longest known pieces, the way the model was trained. */
  pieces(text: string): number[] {
    const out: number[] = [];
    const clean = text
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{Mn}/gu, "");
    for (const [word] of clean.matchAll(/[!-/:-@[-`{-~\p{P}]|[^\s!-/:-@[-`{-~\p{P}]+/gu)) {
      const found: number[] = [];
      for (let at = 0; at < word.length && word.length <= 100; ) {
        let end = word.length,
          id: number | undefined;
        for (; end > at && id === undefined; end--) id = this.ids.get((at ? "##" : "") + word.slice(at, end));
        if (id === undefined) {
          found.length = 0;
          break;
        }
        found.push(id);
        at = end + 1;
      }
      out.push(...found);
    }
    return out;
  }
  embed(text: string): number[] {
    const out = new Float64Array(this.size);
    for (const id of this.pieces(text))
      for (let i = 0; i < this.size; i++) out[i]! += this.vectors[id * this.size + i]! * this.scale[id]!;
    const length = Math.hypot(...out) || 1;
    return Array.from(out, (x) => x / length);
  }
}
/** Every workspace sits two folders below the root, so this holds for the app and for the tests. */
let shared: Embedder | undefined;
export const embedder = () => {
  shared ??= new Embedder(join(process.cwd(), "../../packages/search/model"));
  return shared;
};
