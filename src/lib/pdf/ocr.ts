import { OEM, createWorker, type Worker } from "tesseract.js";
import { OCR_DPI, throwIfCancelled } from "./rasterize";
import type { ImagePlate } from "./types";

let engine: Promise<Worker> | null = null;

/**
 * Every path here points back at this origin. Left to its own devices
 * tesseract.js pulls its core, worker and training data from a CDN, which would
 * mean page images informing a third party that OCR is running.
 */
function boot() {
  return createWorker("eng", OEM.LSTM_ONLY, {
    workerPath: "/tesseract/worker.min.js",
    corePath: "/tesseract/core/",
    langPath: "/tesseract/lang/",
    workerBlobURL: false,
    legacyCore: false,
    legacyLang: false,
    gzip: true,
  });
}

async function reader() {
  if (!engine) {
    engine = boot().then(async (worker) => {
      await worker.setParameters({ user_defined_dpi: String(OCR_DPI) });
      return worker;
    });
  }
  return engine;
}

export async function releaseOcr() {
  const pending = engine;
  engine = null;
  if (pending) await (await pending).terminate();
}

/**
 * Returns one text-only PDF per page: no image, just the recognised words
 * positioned where they were found. Overlaid on the original page this makes it
 * searchable without touching how it looks.
 */
export async function readPages(
  plates: ImagePlate[],
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Array<Uint8Array | null>> {
  throwIfCancelled(signal);
  const worker = await reader();
  const layers: Array<Uint8Array | null> = [];

  for (const [index, plate] of plates.entries()) {
    throwIfCancelled(signal);
    const image = new Blob([plate.bytes as unknown as BlobPart], { type: "image/png" });
    const { data } = await worker.recognize(image, { pdfTextOnly: true }, { pdf: true });
    layers.push(data.pdf ? new Uint8Array(data.pdf) : null);
    onProgress?.(index + 1, plates.length);
  }

  return layers;
}
