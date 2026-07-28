import { engine } from "./engine";
import { releaseOcr } from "./ocr";
import { releaseThumbnails } from "./thumbnails";
import { closeForViewing, registerForViewing } from "./viewer";
import type { PageSpec } from "./types";

/**
 * A document is open in three places at once — the pdf-lib worker that edits
 * it, the pdf.js instance that draws it, and the thumbnail cache keyed off
 * that. This module is the only thing that knows that, so callers open and
 * close a document once and cannot leave a registry behind.
 */

export type OpenResult =
  | { ok: true; docId: string; pages: PageSpec[] }
  | { ok: false; reason: "password" | "damaged" };

const open = new Set<string>();
let minted = 0;

function newDocId() {
  minted += 1;
  return `d${minted}`;
}

export async function openDocument(
  bytes: Uint8Array,
  password?: string,
): Promise<OpenResult> {
  const docId = newDocId();
  const outcome = await engine().openDocument(docId, bytes, password);
  if (!outcome.ok) return outcome;

  // pdf.js is stricter than pdf-lib, so a document can edit but refuse to
  // draw. It is not usable either way, and the half-open document has to go
  // back before anything learns its id.
  try {
    await registerForViewing(docId, bytes, password);
  } catch {
    await closeForViewing(docId);
    await engine().closeDocument(docId);
    return { ok: false, reason: "damaged" };
  }

  open.add(docId);
  return { ok: true, docId, pages: outcome.pages };
}

export async function closeDocument(docId: string) {
  if (!open.delete(docId)) return;
  releaseThumbnails(docId);
  await closeForViewing(docId);
  await engine().closeDocument(docId);
}

/**
 * Everything the workspace was holding. The pdf-lib worker itself is left
 * running: it holds nothing once its documents are closed, and keeping it warm
 * costs less than spawning another one.
 */
export async function closeAllDocuments() {
  await Promise.all([...open].map(closeDocument));
  await releaseOcr();
}
