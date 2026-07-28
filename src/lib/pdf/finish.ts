import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFPage,
} from "@cantoo/pdf-lib";
import { displayPointToMedia, displaySize, normalizeRotation } from "./geometry";
import type { Finish, Numbering } from "./types";

const MARGIN = 28;
const NUMBER_SIZE = 10;

/**
 * The built-in fonts can only encode CP1252, and pdf-lib throws on anything
 * else. A watermark is user-typed, so unencodable characters are dropped rather
 * than allowed to fail the whole export.
 */
const CP1252_HIGH = "€‚ƒ„…†‡ˆ‰Š‹Œ Ž ‘’“”•–—˜™š›œ žŸ";

function encodable(code: number, char: string) {
  if (code >= 0x20 && code <= 0x7e) return true;
  if (code >= 0xa0 && code <= 0xff) return true;
  return code > 0x7f && CP1252_HIGH.includes(char);
}

function toWinAnsi(text: string) {
  let out = "";
  for (const char of text.normalize("NFC")) {
    if (encodable(char.codePointAt(0)!, char)) out += char;
  }
  return out.trim();
}

function label(numbering: Numbering, index: number, total: number) {
  const n = numbering.start + index;
  if (numbering.style === "of-total") return `${n} of ${numbering.start + total - 1}`;
  if (numbering.style === "page-n") return `Page ${n}`;
  return String(n);
}

/**
 * Stamps are positioned against what the reader sees, then converted back into
 * the page's own unrotated coordinates. A stamp is turned by the page's angle
 * so it reads horizontally however the page is oriented.
 */
function placeInView(page: PDFPage) {
  const box = page.getCropBox();
  const angle = normalizeRotation(page.getRotation().angle);
  const view = displaySize(box.width, box.height, angle);

  return {
    view,
    angle,
    at(dx: number, dy: number) {
      const point = displayPointToMedia(dx, dy, box.width, box.height, angle);
      return { x: box.x + point.x, y: box.y + point.y };
    },
  };
}

function stampNumbers(pages: PDFPage[], font: PDFFont, numbering: Numbering) {
  pages.forEach((page, index) => {
    const text = label(numbering, index, pages.length);
    const { view, angle, at } = placeInView(page);
    const width = font.widthOfTextAtSize(text, NUMBER_SIZE);

    const dx = numbering.anchor.endsWith("left")
      ? MARGIN
      : numbering.anchor.endsWith("right")
        ? view.width - MARGIN - width
        : (view.width - width) / 2;
    const dy = numbering.anchor.startsWith("top")
      ? MARGIN + NUMBER_SIZE
      : view.height - MARGIN;

    page.drawText(text, {
      ...at(dx, dy),
      size: NUMBER_SIZE,
      font,
      rotate: degrees(angle),
      color: rgb(0.25, 0.25, 0.25),
    });
  });
}

const DIAGONAL = Math.SQRT1_2;

function stampWatermark(pages: PDFPage[], font: PDFFont, text: string) {
  for (const page of pages) {
    const { view, angle, at } = placeInView(page);

    const span = Math.hypot(view.width, view.height) * 0.62;
    const unit = font.widthOfTextAtSize(text, 100) / 100;
    const size = Math.min(160, span / unit);
    const width = font.widthOfTextAtSize(text, size);

    // Centred on the page, running up and to the right at 45 degrees.
    const dx = view.width / 2 - (width / 2) * DIAGONAL;
    const dy = view.height / 2 + (width / 2) * DIAGONAL;

    page.drawText(text, {
      ...at(dx, dy),
      size,
      font,
      rotate: degrees(angle + 45),
      color: rgb(0.45, 0.45, 0.45),
      opacity: 0.16,
    });
  }
}

/**
 * Producer and creator strings would otherwise announce the toolchain, which is
 * the one piece of metadata this app has any business writing.
 */
export function stripMetadata(doc: PDFDocument) {
  doc.setProducer("");
  doc.setCreator("");
  doc.setTitle("");
  doc.setAuthor("");
  doc.setSubject("");
  doc.setKeywords([]);
}

export async function applyFinish(
  bytes: Uint8Array,
  finish: Finish,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, {
    password: "",
    updateMetadata: false,
  });
  const pages = doc.getPages();

  if (finish.numbers || finish.watermark) {
    const font = await doc.embedFont(StandardFonts.Helvetica);
    if (finish.numbers) stampNumbers(pages, font, finish.numbers);
    if (finish.watermark) {
      const text = toWinAnsi(finish.watermark);
      if (text) stampWatermark(pages, font, text);
    }
  }

  stripMetadata(doc);
  if (finish.password) {
    doc.encrypt({
      userPassword: finish.password,
      ownerPassword: finish.password,
      permissions: { printing: "highResolution", copying: true },
    });
  }

  return doc.save({ useObjectStreams: !finish.password });
}
