import { stripExtension } from "@/lib/format";
import type { SqueezePreset } from "./rasterize";
import type { Finish, Numbering, PageItem, PageRef, SourceDoc } from "./types";

export type Format = "pdf" | "jpg" | "png";
export type Split = "one" | "page" | "source" | "every";
export type Quality = "original" | SqueezePreset;

export type OutputConfig = {
  format: Format;
  split: Split;
  every: number;
  quality: Quality;
  numbers: Numbering | null;
  watermark: string | null;
  password: string | null;
  searchable: boolean;
};

export const DEFAULT_OUTPUT: OutputConfig = {
  format: "pdf",
  split: "one",
  every: 2,
  quality: "original",
  numbers: null,
  watermark: null,
  password: null,
  searchable: false,
};

export const DEFAULT_NUMBERING: Numbering = {
  anchor: "bottom-center",
  style: "plain",
  start: 1,
};

const INTENT_PRESETS: Record<string, Partial<OutputConfig>> = {
  merge: {},
  organize: {},
  rotate: {},
  crop: {},
  "images-in": {},
  split: { split: "page" },
  compress: { quality: "balanced" },
  images: { format: "jpg", quality: "light" },
  numbers: { numbers: DEFAULT_NUMBERING },
  watermark: { watermark: "" },
  protect: { password: "" },
  searchable: { searchable: true },
};

export const KNOWN_INTENTS = Object.keys(INTENT_PRESETS);

export function defaultsFor(intent?: string): OutputConfig {
  return { ...DEFAULT_OUTPUT, ...(intent ? INTENT_PRESETS[intent] : undefined) };
}

/** Images are always re-rendered, so "original" has no meaning for them. */
export function withFormat(config: OutputConfig, format: Format): OutputConfig {
  if (format === "pdf" || config.quality !== "original") return { ...config, format };
  return { ...config, format, quality: "light" };
}

const LABELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function sourceLabel(index: number): string {
  return index < LABELS.length ? LABELS[index] : `#${index + 1}`;
}

/**
 * The sources still contributing a page. A source whose pages have all been
 * removed stays in the workspace so the removal can be undone, but until they
 * come back it names nothing, labels nothing and counts for nothing.
 */
export function presentSources(docs: SourceDoc[], pages: PageItem[]): SourceDoc[] {
  const live = new Set(pages.map((page) => page.docId));
  return docs.filter((doc) => live.has(doc.id));
}

export function labelFor(docs: SourceDoc[], docId: string): string | null {
  if (docs.length < 2) return null;
  const index = docs.findIndex((doc) => doc.id === docId);
  return index === -1 ? null : sourceLabel(index);
}

/** Merged sources have no name of their own, and the app's is not a filename. */
export function baseNameFor(docs: SourceDoc[]): string {
  return docs.length === 1 ? stripExtension(docs[0].name) : "pages";
}

function pad(value: number, width: number) {
  return String(value).padStart(width, "0");
}

/** A named output, extensionless — the format decides the suffix. */
export type OutputGroup = { stem: string; refs: PageRef[] };

function toRef(page: PageItem): PageRef {
  return {
    docId: page.docId,
    pageIndex: page.pageIndex,
    turn: page.turn,
    crop: page.crop,
  };
}

/**
 * Two sources can easily share a name, and outputs that share a name overwrite
 * each other on the way into a zip. Colliding stems are numbered instead.
 */
function withUniqueStems(groups: OutputGroup[]): OutputGroup[] {
  const taken = new Set<string>();
  return groups.map((group) => {
    let stem = group.stem;
    let attempt = 1;
    while (taken.has(stem.toLowerCase())) {
      attempt += 1;
      stem = `${group.stem}-${attempt}`;
    }
    taken.add(stem.toLowerCase());
    return stem === group.stem ? group : { ...group, stem };
  });
}

/**
 * The single answer to "what files will this export produce". Everything that
 * shows or saves outputs derives from this plan, so counts and names can never
 * disagree.
 */
export function planOutputs(
  pages: PageItem[],
  docs: SourceDoc[],
  config: OutputConfig,
): OutputGroup[] {
  return withUniqueStems(planGroups(pages, presentSources(docs, pages), config));
}

function planGroups(
  pages: PageItem[],
  docs: SourceDoc[],
  config: OutputConfig,
): OutputGroup[] {
  if (pages.length === 0) return [];
  const base = baseNameFor(docs);

  // Images are rendered page by page out of one assembled document, so the
  // split choice has nothing to divide.
  if (config.format !== "pdf" || config.split === "one") {
    return [{ stem: base, refs: pages.map(toRef) }];
  }

  if (config.split === "page") {
    const width = String(pages.length).length;
    return pages.map((page, index) => ({
      stem: `${base}-${pad(index + 1, width)}`,
      refs: [toRef(page)],
    }));
  }

  if (config.split === "source") {
    return docs.map((doc) => ({
      stem: stripExtension(doc.name),
      refs: pages.filter((page) => page.docId === doc.id).map(toRef),
    }));
  }

  const size = Math.max(1, config.every);
  const width = String(pages.length).length;
  const batches: OutputGroup[] = [];
  for (let start = 0; start < pages.length; start += size) {
    const slice = pages.slice(start, start + size);
    batches.push({
      stem: `${base}-${pad(start + 1, width)}-${pad(start + slice.length, width)}`,
      refs: slice.map(toRef),
    });
  }
  return batches;
}

/** How many files land on disk. Images produce one per page, not one per group. */
export function outputCount(
  groups: OutputGroup[],
  pages: PageItem[],
  config: OutputConfig,
) {
  return config.format === "pdf" ? groups.length : pages.length;
}

/** Re-rendering preset, or null when pages are passed through untouched. */
export function squeezeFor(config: OutputConfig): SqueezePreset | null {
  return config.quality === "original" ? null : config.quality;
}

/**
 * Stamps and encryption are properties of a PDF. Selecting an image format
 * does not discard them, it just stops them applying — so switching back is
 * lossless and nothing the app reports is ever a promise it will not keep.
 */
export function finishFor(config: OutputConfig): Finish | null {
  if (config.format !== "pdf") return null;
  return {
    numbers: config.numbers ?? undefined,
    watermark: config.watermark || undefined,
    password: config.password || undefined,
  };
}

export function searchableApplies(config: OutputConfig) {
  return config.format === "pdf" && config.searchable;
}
