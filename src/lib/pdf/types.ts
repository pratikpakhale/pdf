import type { Anchor, Box } from "./geometry";

export type SourceDoc = {
  id: string;
  name: string;
};

/** Unrotated media dimensions. Callers apply `rotation` to get what is shown. */
export type PageSpec = {
  width: number;
  height: number;
  rotation: number;
};

export type PageItem = {
  /** Stable identity for drag-and-drop; survives reordering and duplication. */
  id: string;
  docId: string;
  pageIndex: number;
  /** User-applied rotation on top of the page's intrinsic rotation. */
  turn: number;
  width: number;
  height: number;
  rotation: number;
  /** Media-space box, so later rotations leave it undisturbed. */
  crop?: Box;
};

export type PageRef = {
  docId: string;
  pageIndex: number;
  turn: number;
  crop?: Box;
};

export type ImagePlate = {
  bytes: Uint8Array;
  width: number;
  height: number;
};

export type NumberStyle = "plain" | "of-total" | "page-n";

export type Numbering = {
  anchor: Anchor;
  style: NumberStyle;
  start: number;
};

/**
 * Applied in one pass over the finished document: stamps first, then
 * encryption, since encrypting has to be the last thing that happens.
 */
export type Finish = {
  numbers?: Numbering;
  watermark?: string;
  password?: string;
};

export function hasFinish(finish: Finish) {
  return Boolean(finish.numbers || finish.watermark || finish.password);
}
