import { PDFDocument, degrees, type PDFPage } from "@cantoo/pdf-lib";
import { applyFinish, stripMetadata } from "./finish";
import { displayPointToMedia, displaySize, normalizeRotation } from "./geometry";
import { hasFinish, type Finish, type ImagePlate, type PageRef, type PageSpec } from "./types";

const loaded = new Map<string, PDFDocument>();

function requireDoc(docId: string) {
  const doc = loaded.get(docId);
  if (!doc) throw new Error(`Document ${docId} is not open`);
  return doc;
}

function read(bytes: Uint8Array, password = "") {
  return PDFDocument.load(bytes, { password, updateMetadata: false });
}

/**
 * copyPages is far cheaper batched per source document, but output order is
 * arbitrary across sources. So: copy in batches, then replay the caller's order
 * using one cursor per source.
 */
async function collate(target: PDFDocument, refs: PageRef[]) {
  const batches = new Map<string, number[]>();
  for (const ref of refs) {
    const batch = batches.get(ref.docId);
    if (batch) batch.push(ref.pageIndex);
    else batches.set(ref.docId, [ref.pageIndex]);
  }

  const copied = new Map<string, PDFPage[]>();
  for (const [docId, indices] of batches) {
    copied.set(docId, await target.copyPages(requireDoc(docId), indices));
  }

  const cursors = new Map<string, number>();
  for (const ref of refs) {
    const cursor = cursors.get(ref.docId) ?? 0;
    cursors.set(ref.docId, cursor + 1);
    const page = copied.get(ref.docId)![cursor];

    if (ref.turn % 360 !== 0) {
      page.setRotation(degrees(normalizeRotation(page.getRotation().angle + ref.turn)));
    }
    if (ref.crop) {
      // Both boxes, so viewers that ignore one still show the crop.
      page.setCropBox(ref.crop.x, ref.crop.y, ref.crop.width, ref.crop.height);
      page.setMediaBox(ref.crop.x, ref.crop.y, ref.crop.width, ref.crop.height);
    }
    target.addPage(page);
  }
}

export type OpenOutcome =
  | { ok: true; pages: PageSpec[] }
  | { ok: false; reason: "password" | "damaged" };

export async function openDocument(
  docId: string,
  bytes: Uint8Array,
  password?: string,
): Promise<OpenOutcome> {
  let doc: PDFDocument;
  try {
    // An empty password still decrypts documents that only restrict permissions,
    // which is what most "protected" PDFs in the wild actually are.
    doc = await read(bytes, password ?? "");
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const locked = /password/i.test(message);
    return { ok: false, reason: locked ? "password" : "damaged" };
  }

  loaded.set(docId, doc);
  const pages = doc.getPages().map((page) => {
    const { width, height } = page.getSize();
    return { width, height, rotation: normalizeRotation(page.getRotation().angle) };
  });

  return { ok: true, pages };
}

export function closeDocument(docId: string) {
  loaded.delete(docId);
}

export async function assemble(refs: PageRef[]): Promise<Uint8Array> {
  if (refs.length === 0) throw new Error("Nothing to assemble");
  const out = await PDFDocument.create();
  await collate(out, refs);
  stripMetadata(out);
  return out.save({ useObjectStreams: true });
}

/** Rebuilds a PDF from pre-rendered JPEG plates. Pairs with the rasterizer. */
export async function buildFromPlates(plates: ImagePlate[]): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const plate of plates) {
    const image = await out.embedJpg(plate.bytes);
    const page = out.addPage([plate.width, plate.height]);
    page.drawImage(image, { x: 0, y: 0, width: plate.width, height: plate.height });
  }
  stripMetadata(out);
  return out.save({ useObjectStreams: true });
}

const A4 = { width: 595.28, height: 841.89 };

/**
 * Images become ordinary single-page documents at intake, so nothing further
 * downstream has to know an image was ever involved.
 */
export async function pdfFromImage(
  bytes: Uint8Array,
  kind: "jpeg" | "png",
): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  const image = kind === "png" ? await out.embedPng(bytes) : await out.embedJpg(bytes);

  const landscape = image.width > image.height;
  const sheet = landscape ? { width: A4.height, height: A4.width } : A4;
  const fitted = image.scaleToFit(sheet.width, sheet.height);

  const page = out.addPage([sheet.width, sheet.height]);
  page.drawImage(image, {
    x: (sheet.width - fitted.width) / 2,
    y: (sheet.height - fitted.height) / 2,
    width: fitted.width,
    height: fitted.height,
  });

  stripMetadata(out);
  return out.save({ useObjectStreams: true });
}

/**
 * Lays each page's recognised text over the page it came from, invisibly.
 * Because the original page is left untouched, OCR costs nothing in fidelity.
 */
export async function applyTextLayer(
  bytes: Uint8Array,
  layers: Array<Uint8Array | null>,
): Promise<Uint8Array> {
  const doc = await read(bytes);
  const pages = doc.getPages();

  for (const [index, page] of pages.entries()) {
    const layer = layers[index];
    if (!layer) continue;

    const [embedded] = await doc.embedPdf(layer, [0]);
    const box = page.getCropBox();
    const angle = normalizeRotation(page.getRotation().angle);
    const view = displaySize(box.width, box.height, angle);
    const origin = displayPointToMedia(0, view.height, box.width, box.height, angle);

    page.drawPage(embedded, {
      x: box.x + origin.x,
      y: box.y + origin.y,
      width: view.width,
      height: view.height,
      rotate: degrees(angle),
    });
  }

  stripMetadata(doc);
  return doc.save({ useObjectStreams: true });
}

export function finalize(bytes: Uint8Array, finish: Finish): Promise<Uint8Array> {
  return hasFinish(finish) ? applyFinish(bytes, finish) : Promise.resolve(bytes);
}
