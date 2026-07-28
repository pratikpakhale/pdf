import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  PageViewport,
} from "pdfjs-dist";

type PdfjsModule = typeof import("pdfjs-dist");

let modulePromise: Promise<PdfjsModule> | null = null;

/**
 * Loaded lazily so pdf.js and its worker never reach the server bundle or the
 * initial client chunk.
 */
function loadPdfjs(): Promise<PdfjsModule> {
  if (!modulePromise) {
    modulePromise = import("pdfjs-dist").then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();
      return lib;
    });
  }
  return modulePromise;
}

/**
 * Every one of these would otherwise be fetched from a CDN at first use, which
 * would break `connect-src 'self'` and put bytes on the meter. They are copied
 * into public/ by scripts/vendor-assets.mjs.
 */
const ASSETS = {
  wasmUrl: "/pdfjs/wasm/",
  standardFontDataUrl: "/pdfjs/standard_fonts/",
  iccUrl: "/pdfjs/iccs/",
  cMapUrl: "/pdfjs/cmaps/",
  cMapPacked: true,
} as const;

/**
 * pdf.js transfers the buffer it is handed to its own worker, which detaches
 * the caller's copy — hence the private slice.
 */
async function start(bytes: Uint8Array, password?: string) {
  const lib = await loadPdfjs();
  return lib.getDocument({ data: bytes.slice(), password, ...ASSETS });
}

const tasks = new Map<string, Promise<PDFDocumentLoadingTask>>();
const documents = new Map<string, Promise<PDFDocumentProxy>>();

export function registerForViewing(
  key: string,
  bytes: Uint8Array,
  password?: string,
): Promise<PDFDocumentProxy> {
  const existing = documents.get(key);
  if (existing) return existing;

  const task = start(bytes, password);
  tasks.set(key, task);
  const opened = task.then((loading) => loading.promise);
  documents.set(key, opened);
  return opened;
}

export function requireRegistered(key: string) {
  const opened = documents.get(key);
  if (!opened) throw new Error(`Document ${key} is not open for viewing`);
  return opened;
}

export async function closeForViewing(key: string) {
  const opened = documents.get(key);
  const task = tasks.get(key);
  documents.delete(key);
  tasks.delete(key);

  // Settled or rejected, the loading task still has to be destroyed, so the
  // two are awaited independently.
  try {
    if (opened) await opened;
  } catch {
    // Never finished opening; there is still a task to tear down.
  }
  try {
    if (task) await (await task).destroy();
  } catch {
    // Already torn down. Nothing left to release.
  }
}

/** For one-shot reads that manage their own lifetime, like the rasterizer. */
export function openDetached(bytes: Uint8Array) {
  return start(bytes);
}

export function paintTo(
  canvas: HTMLCanvasElement,
  viewport: PageViewport,
): CanvasRenderingContext2D {
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("This browser did not provide a 2D canvas");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return context;
}
