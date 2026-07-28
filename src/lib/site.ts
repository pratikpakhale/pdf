/**
 * The one place the app's public identity is written down. Canonical URLs, the
 * sitemap, the manifest and every social card derive from here, so they cannot
 * drift apart.
 */

export const SITE_URL = "https://pdf.pakhale.com";

export const SITE_NAME = "PDF.";

export const SITE_TITLE = "Merge, split and compress PDFs without uploading";

export const SITE_DESCRIPTION =
  "Merge, split, compress, crop, number, watermark and lock PDFs in your browser. No uploads, no account — with a live meter showing the bytes that leave.";

export const SITE_TAGLINE = "No server ever sees your files";

/**
 * Bumped when the pages themselves change, rather than derived from the clock:
 * a lastmod that moves on every deploy teaches crawlers to ignore it.
 */
export const CONTENT_UPDATED = new Date("2026-07-28");

export const KEYWORDS = [
  "merge pdf",
  "split pdf",
  "compress pdf",
  "rotate pdf",
  "crop pdf",
  "pdf to jpg",
  "jpg to pdf",
  "watermark pdf",
  "password protect pdf",
  "unlock pdf",
  "add page numbers to pdf",
  "searchable pdf ocr",
  "offline pdf editor",
  "private pdf editor",
  "pdf editor no upload",
];
