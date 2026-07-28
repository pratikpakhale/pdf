import { displayRectToMediaBox, displaySize, type Box } from "./geometry";
import type { PageItem } from "./types";

export type Selection = {
  ids: Set<string>;
  /** Where a shift-range starts. Dropped when the page it names goes away. */
  anchor: string | null;
};

export const EMPTY_SELECTION: Selection = { ids: new Set(), anchor: null };

export function selectPage(
  pages: PageItem[],
  selection: Selection,
  id: string,
  additive: boolean,
): Selection {
  if (additive && selection.anchor) {
    const from = pages.findIndex((page) => page.id === selection.anchor);
    const to = pages.findIndex((page) => page.id === id);
    if (from !== -1 && to !== -1) {
      const [start, end] = from < to ? [from, to] : [to, from];
      const ids = new Set(selection.ids);
      for (let index = start; index <= end; index += 1) ids.add(pages[index].id);
      return { ids, anchor: selection.anchor };
    }
  }

  const ids = new Set(selection.ids);
  if (ids.has(id)) ids.delete(id);
  else ids.add(id);
  return { ids, anchor: id };
}

export function selectAll(pages: PageItem[]): Selection {
  return { ids: new Set(pages.map((page) => page.id)), anchor: null };
}

/** Keeps the selection a subset of the pages that still exist. */
export function pruneSelection(selection: Selection, pages: PageItem[]): Selection {
  const alive = new Set(pages.map((page) => page.id));
  const ids = new Set<string>();
  for (const id of selection.ids) if (alive.has(id)) ids.add(id);
  const anchor = selection.anchor && alive.has(selection.anchor) ? selection.anchor : null;
  return { ids, anchor };
}

export function rotatePages(
  pages: PageItem[],
  ids: ReadonlySet<string>,
  degrees: number,
): PageItem[] {
  return pages.map((page) =>
    ids.has(page.id) ? { ...page, turn: (page.turn + degrees + 360) % 360 } : page,
  );
}

export function movePage(pages: PageItem[], activeId: string, overId: string): PageItem[] {
  const from = pages.findIndex((page) => page.id === activeId);
  const to = pages.findIndex((page) => page.id === overId);
  if (from === -1 || to === -1 || from === to) return pages;
  const next = [...pages];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export type RemovedPage = { page: PageItem; index: number };

export function removePages(
  pages: PageItem[],
  ids: ReadonlySet<string>,
): { pages: PageItem[]; removed: RemovedPage[] } {
  const removed = pages
    .map((page, index) => ({ page, index }))
    .filter((entry) => ids.has(entry.page.id));
  if (removed.length === 0) return { pages, removed };
  return { pages: pages.filter((page) => !ids.has(page.id)), removed };
}

/**
 * Puts removed pages back where they were. Indices are replayed in ascending
 * order so each insertion lands before the next one shifts anything.
 */
export function restorePages(pages: PageItem[], removed: RemovedPage[]): PageItem[] {
  const restored = [...pages];
  for (const entry of [...removed].sort((a, b) => a.index - b.index)) {
    restored.splice(Math.min(entry.index, restored.length), 0, entry.page);
  }
  return restored;
}

/**
 * A crop drawn on one page, expressed as a fraction of what was on screen, and
 * applied to every selected page whatever its size or orientation.
 */
export function cropPages(
  pages: PageItem[],
  ids: ReadonlySet<string>,
  fraction: Box,
): PageItem[] {
  return pages.map((page) => {
    if (!ids.has(page.id)) return page;
    const angle = page.rotation + page.turn;
    const view = displaySize(page.width, page.height, angle);
    const rect = {
      x: fraction.x * view.width,
      y: fraction.y * view.height,
      width: fraction.width * view.width,
      height: fraction.height * view.height,
    };
    return {
      ...page,
      crop: displayRectToMediaBox(rect, page.width, page.height, angle),
    };
  });
}

export function clearCrop(pages: PageItem[], ids: ReadonlySet<string>): PageItem[] {
  return pages.map((page) => (ids.has(page.id) ? { ...page, crop: undefined } : page));
}
