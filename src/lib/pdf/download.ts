import { zip } from "fflate";
import type { ExportedFile } from "./export";

function asBlob(bytes: Uint8Array, type: string) {
  return new Blob([bytes as unknown as BlobPart], { type });
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function downloadFile(bytes: Uint8Array, filename: string, type: string) {
  saveBlob(asBlob(bytes, type), filename);
}

/** One file saves as itself; several are packed, so a single click gets them all. */
export function deliver(files: ExportedFile[], zipStem: string) {
  if (files.length === 1) {
    downloadFile(files[0].bytes, files[0].name, files[0].type);
    return Promise.resolve();
  }
  return downloadZip(files, `${zipStem}.zip`);
}

function downloadZip(
  files: Array<{ name: string; bytes: Uint8Array }>,
  filename: string,
) {
  const payload: Record<string, Uint8Array> = {};
  for (const file of files) payload[file.name] = file.bytes;

  return new Promise<void>((resolve, reject) => {
    // PDF streams are already compressed; store-only keeps this near-instant.
    zip(payload, { level: 0 }, (error, data) => {
      if (error) return reject(error);
      saveBlob(asBlob(data, "application/zip"), filename);
      resolve();
    });
  });
}
