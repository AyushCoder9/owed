// Puts the OCR engine and the PDF worker on our own address, so reading a document never contacts anyone else.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const out = new URL("../public/vendor/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const ort = dirname(require.resolve("onnxruntime-web"));
// The OCR package asks for the graphics-card build by name. We only use the processor, and the plain build is half the size.
copyFileSync(join(ort, "ort-wasm-simd-threaded.mjs"), join(out, "ort-wasm-simd-threaded.jsep.mjs"));
copyFileSync(join(ort, "ort-wasm-simd-threaded.wasm"), join(out, "ort-wasm-simd-threaded.wasm"));
copyFileSync(require.resolve("pdfjs-dist/build/pdf.worker.min.mjs"), join(out, "pdf.worker.min.mjs"));

// App bundlers can't follow the OCR package's own worker, so we build ours here.
await build({
  entryPoints: [new URL("../lib/client/ocr.worker.ts", import.meta.url).pathname],
  bundle: true,
  format: "esm",
  minify: true,
  outfile: join(out, "ocr-worker.js"),
  platform: "browser",
  external: ["fs", "path", "crypto"],
  logLevel: "error",
});
