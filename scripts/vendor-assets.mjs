/**
 * Copies every runtime asset pdf.js and Tesseract would otherwise fetch from a
 * CDN into public/, so the app can hold `connect-src 'self'` and make no
 * outbound request at runtime. Run by postinstall; safe to re-run.
 */
import { cp, mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const modules = join(root, "node_modules");
const publicDir = join(root, "public");

const LANG = "eng";
const TESSDATA = `https://tessdata.projectnaptha.com/4.0.0_fast/${LANG}.traineddata.gz`;

async function copyDir(from, to) {
  await mkdir(dirname(to), { recursive: true });
  await cp(from, to, { recursive: true, force: true });
}

async function sizeOf(path) {
  let total = 0;
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const full = join(path, entry.name);
    total += entry.isDirectory()
      ? await sizeOf(full)
      : (await stat(full)).size;
  }
  return total;
}

async function vendorPdfjs() {
  const source = join(modules, "pdfjs-dist");
  for (const dir of ["wasm", "cmaps", "iccs", "standard_fonts"]) {
    await copyDir(join(source, dir), join(publicDir, "pdfjs", dir));
  }
}

async function vendorTesseract() {
  const target = join(publicDir, "tesseract");
  await mkdir(join(target, "core"), { recursive: true });
  await mkdir(join(target, "lang"), { recursive: true });

  await cp(
    join(modules, "tesseract.js", "dist", "worker.min.js"),
    join(target, "worker.min.js"),
    { force: true },
  );

  // tesseract.js only ever importScripts the `.wasm.js` builds, and picks among
  // these three by probing for SIMD. The legacy engine is never used, so its
  // builds and every separate `.wasm` are left behind.
  const core = join(modules, "tesseract.js-core");
  const variants = [
    "tesseract-core-lstm.wasm.js",
    "tesseract-core-simd-lstm.wasm.js",
    "tesseract-core-relaxedsimd-lstm.wasm.js",
  ];
  for (const name of variants) {
    await cp(join(core, name), join(target, "core", name), { force: true });
  }

  const langFile = join(target, "lang", `${LANG}.traineddata.gz`);
  if (existsSync(langFile)) return;

  const response = await fetch(TESSDATA);
  if (!response.ok) {
    throw new Error(`Could not download ${LANG} training data: ${response.status}`);
  }
  await writeFile(langFile, Buffer.from(await response.arrayBuffer()));
}

await vendorPdfjs();
await vendorTesseract();

const report = await Promise.all(
  ["pdfjs", "tesseract"].map(async (name) => {
    const bytes = await sizeOf(join(publicDir, name));
    return `${name} ${(bytes / 1048576).toFixed(1)} MB`;
  }),
);
console.log(`Vendored runtime assets: ${report.join(", ")}`);
