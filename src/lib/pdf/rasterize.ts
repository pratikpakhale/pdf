import type { ImagePlate } from "./types";
import { openDetached, paintTo } from "./viewer";

export type SqueezePreset = "light" | "balanced" | "extreme";

/**
 * PDF user space is 72 units per inch, so render scale is target DPI over 72.
 */
export const SQUEEZE: Record<SqueezePreset, { dpi: number; quality: number }> = {
  light: { dpi: 150, quality: 0.82 },
  balanced: { dpi: 120, quality: 0.72 },
  extreme: { dpi: 96, quality: 0.6 },
};

export type RenderOptions = {
  dpi: number;
  type: "image/jpeg" | "image/png";
  quality?: number;
  signal?: AbortSignal;
};

export const OCR_DPI = 200;

export class Cancelled extends Error {
  constructor() {
    super("Cancelled");
    this.name = "Cancelled";
  }
}

export function throwIfCancelled(signal?: AbortSignal) {
  if (signal?.aborted) throw new Cancelled();
}

export async function renderPages(
  bytes: Uint8Array,
  options: RenderOptions,
  onProgress?: (done: number, total: number) => void,
): Promise<ImagePlate[]> {
  throwIfCancelled(options.signal);
  const task = await openDetached(bytes);
  const doc = await task.promise;
  const plates: ImagePlate[] = [];

  try {
    for (let index = 1; index <= doc.numPages; index += 1) {
      throwIfCancelled(options.signal);
      const page = await doc.getPage(index);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: options.dpi / 72 });

      const canvas = document.createElement("canvas");
      const canvasContext = paintTo(canvas, viewport);
      await page.render({ canvas, canvasContext, viewport }).promise;
      page.cleanup();

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, options.type, options.quality),
      );
      canvas.width = 0;
      canvas.height = 0;
      if (!blob) throw new Error(`Page ${index} would not render`);

      plates.push({
        bytes: new Uint8Array(await blob.arrayBuffer()),
        width: base.width,
        height: base.height,
      });
      onProgress?.(index, doc.numPages);
    }
  } finally {
    await task.destroy();
  }

  return plates;
}
