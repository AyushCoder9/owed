import { PaddleOCR } from "@paddleocr/paddleocr-js";

/** Runs the whole reading engine off the page, so typing and scrolling stay smooth. */
export type OcrLine = { text: string; score: number; poly: [number, number][] };
export type OcrReply = { id: number } & ({ lines: OcrLine[] } | { error: string });

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<{ id: number; image: ImageData }>) => void) | null;
  postMessage: (m: OcrReply) => void;
  location: Location;
};
const at = scope.location.origin;
const engine = PaddleOCR.create({
  textDetectionModelName: "PP-OCRv6_tiny_det",
  textDetectionModelAsset: { url: `${at}/ocr/PP-OCRv6_tiny_det.tar` },
  textRecognitionModelName: "PP-OCRv6_tiny_rec",
  textRecognitionModelAsset: { url: `${at}/ocr/PP-OCRv6_tiny_rec.tar` },
  ortOptions: { backend: "wasm", wasmPaths: `${at}/vendor/`, numThreads: 1, simd: true },
});
/** The engine draws through page-only names. A worker has the same canvas under another one, so we point them at it once the engine is up. */
const ready = engine.then((ocr) => {
  Object.assign(self, {
    document: { createElement: () => new OffscreenCanvas(1, 1) },
    HTMLCanvasElement: OffscreenCanvas,
    HTMLImageElement: class {},
  });
  return ocr;
});
scope.onmessage = async ({ data: { id, image } }) => {
  try {
    const [r] = await (await ready).predict(image);
    scope.postMessage({
      id,
      lines: (r?.items ?? []).map((i) => ({
        text: i.text,
        score: i.score,
        poly: Array.from(i.poly as unknown as [number, number][], (p) => [p[0], p[1]] as [number, number]),
      })),
    });
  } catch (e) {
    scope.postMessage({ id, error: String(e) });
  }
};
