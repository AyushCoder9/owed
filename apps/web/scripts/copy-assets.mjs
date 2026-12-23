// Puts the OCR engine and the PDF worker on our own address, so reading a document never contacts anyone else.
import { copyFileSync, cpSync, mkdirSync } from "node:fs";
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

// The OCR package starts its own worker from a path beside itself, which app bundlers can't follow. Building it here keeps the pair together.
const paddle = dirname(new URL(import.meta.resolve("@paddleocr/paddleocr-js")).pathname);
await build({ entryPoints: [join(paddle, "index.mjs")], bundle: true, format: "esm", minify: true, outfile: join(out, "ocr.mjs"), platform: "browser", external: ["fs", "path", "crypto"], logLevel: "error" });
cpSync(join(paddle, "assets"), join(out, "assets"), { recursive: true, filter: (f) => !f.endsWith(".map") });
