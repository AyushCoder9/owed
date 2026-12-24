import { type Doc, fixDigits, type Word } from "@owed/core";
import type { OcrLine, OcrReply } from "./ocr.worker";

/** `unsure` means the on-device reader found little it trusts, as happens with scripts it was not trained on. */
export type ReadResult = { kind: Doc["kind"]; text: string; words?: Word[]; pages: Blob[]; unsure?: boolean };
export type Progress = (step: "loading" | "reading" | "listening") => void;
export class CannotRead extends Error {
  constructor(readonly why: "type" | "size" | "empty" | "locked" | "voice" | "slow") {
    super(why);
  }
}
const MAX_FILE = 25_000_000,
  MAX_PAGES = 12;

type Job = { ok: (lines: OcrLine[]) => void; bad: (e: Error) => void };
let worker: Worker | undefined;
let nextId = 0;
const jobs = new Map<number, Job>();
function recognise(image: ImageData): Promise<OcrLine[]> {
  if (!worker) {
    worker = new Worker("/vendor/ocr-worker.js", { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<OcrReply>) => {
      const job = jobs.get(data.id);
      jobs.delete(data.id);
      if ("lines" in data) job?.ok(data.lines);
      else job?.bad(new Error(data.error));
    };
    // A failed download must not block the next try, so the worker is thrown away.
    worker.onerror = () => {
      worker?.terminate();
      worker = undefined;
      for (const j of jobs.values()) j.bad(new Error("reader failed"));
      jobs.clear();
    };
  }
  const id = nextId++,
    current = worker;
  return new Promise((ok, bad) => {
    jobs.set(id, { ok, bad });
    // On a stalled connection the download never fails by itself. Give up in time to say so.
    setTimeout(() => {
      if (!jobs.has(id)) return;
      current.terminate();
      if (worker === current) worker = undefined;
      jobs.delete(id);
      bad(new CannotRead("slow"));
    }, 90_000);
    current.postMessage({ id, image });
  });
}

type Box = { text: string; x: number; y: number; w: number; h: number };
/** Joins pieces into lines in reading order, and records where each piece landed in the text. */
export function layOut(pages: Box[][]): { text: string; words: Word[] } {
  let text = "";
  const words: Word[] = [];
  pages.forEach((boxes, page) => {
    const lines: Box[][] = [];
    for (const b of [...boxes].sort((a, z) => a.y + a.h / 2 - (z.y + z.h / 2))) {
      const line = lines.at(-1),
        first = line?.[0];
      if (line && first && Math.abs(first.y + first.h / 2 - (b.y + b.h / 2)) < Math.max(first.h, b.h) * 0.5)
        line.push(b);
      else lines.push([b]);
    }
    if (page > 0) text += "\n";
    let bottom: number | null = null;
    for (const line of lines) {
      const top = Math.min(...line.map((b) => b.y)),
        height = Math.max(...line.map((b) => b.h));
      if (bottom !== null && top - bottom > height * 1.1) text += "\n";
      bottom = top + height;
      for (const [i, b] of line.sort((a, z) => a.x - z.x).entries()) {
        const before = line[i - 1];
        if (before) text += b.x - (before.x + before.w) > 0.04 ? "   " : " ";
        words.push({ start: text.length, end: text.length + b.text.length, page, x: b.x, y: b.y, w: b.w, h: b.h });
        text += b.text;
      }
      text += "\n";
    }
  });
  return { text: text.trimEnd(), words };
}

const toBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new CannotRead("empty"))), "image/jpeg", 0.85));
function canvasOf(w: number, h: number) {
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(w), height: Math.round(h) });
  return { canvas, ctx: canvas.getContext("2d")! };
}

async function readPictures(canvases: HTMLCanvasElement[], on: Progress): Promise<{ boxes: Box[][]; unsure: boolean }> {
  on("loading");
  const out: Box[][] = [];
  let sum = 0,
    seen = 0;
  for (const c of canvases) {
    const lines = await recognise(c.getContext("2d")!.getImageData(0, 0, c.width, c.height));
    on("reading");
    for (const l of lines) {
      sum += l.score * Math.max(1, l.text.length);
      seen += Math.max(1, l.text.length);
    }
    out.push(
      lines
        .filter((i) => i.score > 0.5 && i.text.trim())
        .map((i) => {
          const xs = i.poly.map((p) => p[0]),
            ys = i.poly.map((p) => p[1]);
          const x = Math.min(...xs) / c.width,
            y = Math.min(...ys) / c.height;
          return { text: i.text.trim(), x, y, w: Math.max(...xs) / c.width - x, h: Math.max(...ys) / c.height - y };
        }),
    );
  }
  return { boxes: out, unsure: seen < 20 || sum / seen < 0.8 };
}

async function readImage(file: Blob, on: Progress): Promise<ReadResult> {
  // The browser applies the photo's rotation for us. Big photos are scaled down, which also speeds up reading.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new CannotRead("type");
  });
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const { canvas, ctx } = canvasOf(bitmap.width * scale, bitmap.height * scale);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const { boxes, unsure } = await readPictures([canvas], on);
  const { text, words } = layOut(boxes);
  return { kind: "image", text: fixDigits(text), words, pages: [await toBlob(canvas)], unsure };
}

async function readPdf(file: Blob, on: Progress): Promise<ReadResult> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  const pdf = await task.promise.catch((e: Error) => {
    throw new CannotRead(e.name === "PasswordException" ? "locked" : "type");
  });
  on("reading");
  const canvases: HTMLCanvasElement[] = [],
    boxes: Box[][] = [];
  for (let n = 1; n <= Math.min(pdf.numPages, MAX_PAGES); n++) {
    const page = await pdf.getPage(n),
      view = page.getViewport({ scale: 1.6 });
    const { canvas } = canvasOf(view.width, view.height);
    await page.render({ canvas, viewport: view }).promise;
    canvases.push(canvas);
    const { items } = await page.getTextContent();
    boxes.push(
      items.flatMap((i) => {
        if (!("str" in i) || !i.str.trim()) return [];
        const [x = 0, y = 0] = view.convertToViewportPoint(i.transform[4], i.transform[5]);
        const h = Math.hypot(i.transform[2], i.transform[3]) * 1.6;
        return [
          {
            text: i.str.trim(),
            x: x / view.width,
            y: (y - h) / view.height,
            w: (i.width * 1.6) / view.width,
            h: (h * 1.2) / view.height,
          },
        ];
      }),
    );
  }
  const pages = await Promise.all(canvases.map(toBlob));
  // A scanned PDF holds pictures, not text, so it is read like a photo.
  const scanned = boxes.flat().reduce((n, b) => n + b.text.length, 0) < 40;
  const seen = scanned ? await readPictures(canvases, on) : { boxes, unsure: false };
  const { text, words } = layOut(seen.boxes);
  const out = { kind: "pdf" as const, text: scanned ? fixDigits(text) : text, words, pages, unsure: seen.unsure };
  await task.destroy();
  return out;
}

/** Reads a saved .eml: the useful headers and the plain text part. */
export function readEml(raw: string): string {
  const [head = "", ...rest] = raw.replace(/\r\n/g, "\n").split("\n\n");
  const unfolded = head.replace(/\n[ \t]+/g, " ");
  const header = (n: string, from = unfolded) => from.match(new RegExp(`^${n}:\\s*(.+)$`, "im"))?.[1]?.trim() ?? "";
  const decode = (body: string, how: string) => {
    if (/base64/i.test(how))
      return new TextDecoder().decode(Uint8Array.from(atob(body.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
    if (!/quoted-printable/i.test(how)) return body;
    const bytes = body
      .replace(/=\n/g, "")
      .replace(/=([0-9A-F]{2})/gi, (_, h: string) => String.fromCharCode(Number.parseInt(h, 16)));
    return new TextDecoder().decode(Uint8Array.from(bytes, (c) => c.charCodeAt(0)));
  };
  const strip = (html: string) =>
    new DOMParser().parseFromString(html.replace(/<(br|\/p|\/div|\/tr|\/li)[^>]*>/gi, "$&\n"), "text/html").body
      .textContent ?? "";
  let body = rest.join("\n\n");
  const boundary = unfolded.match(/boundary="?([^";\n]+)"?/i)?.[1];
  if (!boundary) body = decode(body, header("Content-Transfer-Encoding"));
  else {
    const parts = body.split(`--${boundary}`).map((p) => {
      const [h = "", ...b] = p.replace(/^\n/, "").split("\n\n");
      return { h, b: b.join("\n\n") };
    });
    const part = parts.find((p) => /text\/plain/i.test(p.h)) ?? parts.find((p) => /text\/html/i.test(p.h));
    body = part ? decode(part.b, header("Content-Transfer-Encoding", part.h)) : "";
    if (part && /text\/html/i.test(part.h)) body = strip(body);
  }
  if (/text\/html/i.test(header("Content-Type"))) body = strip(body);
  return [
    `From: ${header("From")
      .replace(/<[^>]*>/g, "")
      .trim()}`,
    `Subject: ${header("Subject")}`,
    header("Date") && `Date: ${header("Date")}`,
    "",
    body.trim(),
  ]
    .filter((l) => l !== "")
    .join("\n");
}

/**
 * Reads a file on this device. When a picture defeats the reader, `online` may offer another way.
 * It returns null if the user would rather not send the picture.
 */
export async function readFile(
  file: File,
  on: Progress,
  listen: (f: File) => Promise<string>,
  online: (pages: Blob[]) => Promise<string | null> = async () => null,
): Promise<ReadResult> {
  if (file.size > MAX_FILE) throw new CannotRead("size");
  const name = file.name.toLowerCase();
  let out: ReadResult;
  if (file.type.startsWith("image/") || /\.(jpe?g|png|webp|heic)$/.test(name)) out = await readImage(file, on);
  else if (file.type === "application/pdf" || name.endsWith(".pdf")) out = await readPdf(file, on);
  else if (/^(audio|video)\//.test(file.type) || /\.(ogg|opus|m4a|mp3|wav)$/.test(name)) {
    on("listening");
    out = { kind: "voice", text: await listen(file), pages: [] };
  } else if (file.type.startsWith("text/") || /\.(txt|eml|csv|md)$/.test(name)) {
    const raw = (await file.text()).replace(/\r\n/g, "\n").replace(/[\u200e\u200f\ufeff]/g, "");
    const eml = name.endsWith(".eml");
    out = {
      kind: eml ? "email" : /^\[?\d{1,2}[/.]\d{1,2}[/.]\d{2,4},/m.test(raw) ? "chat" : "text",
      text: eml ? readEml(raw) : raw,
      pages: [],
    };
  } else throw new CannotRead("type");
  if (out.unsure) {
    const better = await online(out.pages);
    // Its word positions belonged to the first reading, so they go with it.
    if (better?.trim()) out = { kind: out.kind, text: better, pages: out.pages };
  }
  if (!out.text.trim()) throw new CannotRead("empty");
  return { ...out, text: out.text.slice(0, 100_000) };
}
export async function hashOf(file: Blob): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
