import { paintTo, requireRegistered } from "./viewer";

const CONCURRENCY = 3;
const cache = new Map<string, string>();
const inflight = new Map<string, Promise<string>>();
const byDoc = new Map<string, Set<string>>();
const released = new Set<string>();

let active = 0;
const waiting: Array<() => void> = [];

async function gate<T>(task: () => Promise<T>): Promise<T> {
  if (active >= CONCURRENCY) {
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
  active += 1;
  try {
    return await task();
  } finally {
    active -= 1;
    waiting.shift()?.();
  }
}

function track(docId: string, key: string) {
  const keys = byDoc.get(docId);
  if (keys) keys.add(key);
  else byDoc.set(docId, new Set([key]));
}

export function renderThumbnail(
  docId: string,
  pageIndex: number,
  targetWidth = 260,
): Promise<string> {
  const key = `${docId}:${pageIndex}:${targetWidth}`;
  const ready = cache.get(key);
  if (ready) return Promise.resolve(ready);
  const pending = inflight.get(key);
  if (pending) return pending;

  const job = gate(async () => {
    const doc = await requireRegistered(docId);
    const page = await doc.getPage(pageIndex + 1);
    const base = page.getViewport({ scale: 1 });
    const density = Math.min(2, globalThis.devicePixelRatio || 1);
    const viewport = page.getViewport({
      scale: (targetWidth / base.width) * density,
    });

    const canvas = document.createElement("canvas");
    const canvasContext = paintTo(canvas, viewport);
    await page.render({ canvas, canvasContext, viewport }).promise;
    page.cleanup();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82),
    );
    canvas.width = 0;
    canvas.height = 0;
    if (!blob) throw new Error(`Page ${pageIndex + 1} would not render`);

    // The document can have been closed while this was rendering. Caching now
    // would resurrect the entry that releaseThumbnails just emptied and leak
    // the URL for the life of the tab, since no later release covers it.
    if (released.has(docId)) throw new Error(`Document ${docId} was closed while rendering`);

    const url = URL.createObjectURL(blob);
    cache.set(key, url);
    track(docId, key);
    return url;
  }).finally(() => inflight.delete(key));

  inflight.set(key, job);
  return job;
}

export function releaseThumbnails(docId: string) {
  // Document ids are never reused, so this stays true for the tab's lifetime.
  released.add(docId);

  const keys = byDoc.get(docId);
  if (!keys) return;
  for (const key of keys) {
    const url = cache.get(key);
    if (url) URL.revokeObjectURL(url);
    cache.delete(key);
  }
  byDoc.delete(docId);
}
