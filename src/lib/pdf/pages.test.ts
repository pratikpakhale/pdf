import { describe, expect, it } from "vitest";
import {
  EMPTY_SELECTION,
  clearCrop,
  cropPages,
  movePage,
  pruneSelection,
  removePages,
  restorePages,
  rotatePages,
  selectAll,
  selectPage,
  type Selection,
} from "./pages";
import type { PageItem } from "./types";

function page(id: string, patch: Partial<PageItem> = {}): PageItem {
  return {
    id,
    docId: "d1",
    pageIndex: 0,
    turn: 0,
    width: 400,
    height: 600,
    rotation: 0,
    ...patch,
  };
}

const pages = ["p1", "p2", "p3", "p4", "p5"].map((id, index) =>
  page(id, { pageIndex: index }),
);

const selection = (ids: string[], anchor: string | null = null): Selection => ({
  ids: new Set(ids),
  anchor,
});

const ids = (result: Selection) => [...result.ids].sort();

describe("selectPage", () => {
  it("adds, then removes, on repeated plain clicks", () => {
    const first = selectPage(pages, EMPTY_SELECTION, "p2", false);
    expect(ids(first)).toEqual(["p2"]);
    expect(ids(selectPage(pages, first, "p2", false))).toEqual([]);
  });

  it("remembers the last plainly-clicked page as the anchor", () => {
    expect(selectPage(pages, EMPTY_SELECTION, "p3", false).anchor).toBe("p3");
  });

  it("extends from the anchor to the clicked page", () => {
    const anchored = selectPage(pages, EMPTY_SELECTION, "p2", false);
    expect(ids(selectPage(pages, anchored, "p4", true))).toEqual(["p2", "p3", "p4"]);
  });

  it("extends backwards just as well", () => {
    const anchored = selectPage(pages, EMPTY_SELECTION, "p4", false);
    expect(ids(selectPage(pages, anchored, "p2", true))).toEqual(["p2", "p3", "p4"]);
  });

  it("keeps the anchor put while a range is being adjusted", () => {
    const anchored = selectPage(pages, EMPTY_SELECTION, "p2", false);
    const ranged = selectPage(pages, anchored, "p4", true);
    expect(ranged.anchor).toBe("p2");
    expect(ids(selectPage(pages, ranged, "p3", true))).toEqual(["p2", "p3", "p4"]);
  });

  it("falls back to a plain toggle when there is no anchor", () => {
    expect(ids(selectPage(pages, EMPTY_SELECTION, "p3", true))).toEqual(["p3"]);
  });

  it("falls back to a plain toggle when the anchor names a page that is gone", () => {
    const stale = selection(["p2"], "gone");
    const result = selectPage(pages, stale, "p4", true);
    expect(ids(result)).toEqual(["p2", "p4"]);
    expect(result.anchor).toBe("p4");
  });

  it("does not mutate the selection it was given", () => {
    const before = selection(["p1"]);
    selectPage(pages, before, "p2", false);
    expect([...before.ids]).toEqual(["p1"]);
  });
});

describe("pruneSelection", () => {
  it("drops ids whose pages are gone", () => {
    const result = pruneSelection(selection(["p1", "p9"]), pages);
    expect(ids(result)).toEqual(["p1"]);
  });

  it("drops an anchor whose page is gone", () => {
    expect(pruneSelection(selection(["p1"], "p9"), pages).anchor).toBeNull();
    expect(pruneSelection(selection(["p1"], "p1"), pages).anchor).toBe("p1");
  });
});

describe("selectAll", () => {
  it("takes every page and anchors nowhere", () => {
    const result = selectAll(pages);
    expect(result.ids.size).toBe(pages.length);
    expect(result.anchor).toBeNull();
  });
});

describe("rotatePages", () => {
  it("turns only the pages named", () => {
    const result = rotatePages(pages, new Set(["p2"]), 90);
    expect(result[1].turn).toBe(90);
    expect(result[0].turn).toBe(0);
  });

  it("keeps the turn within a full circle in both directions", () => {
    const turned = rotatePages(pages, new Set(["p1"]), 270);
    expect(rotatePages(turned, new Set(["p1"]), 90)[0].turn).toBe(0);
    expect(rotatePages(pages, new Set(["p1"]), -90)[0].turn).toBe(270);
  });

  it("leaves untouched pages identical, so they need no re-render", () => {
    const result = rotatePages(pages, new Set(["p2"]), 90);
    expect(result[0]).toBe(pages[0]);
    expect(result[1]).not.toBe(pages[1]);
  });
});

describe("movePage", () => {
  const order = (items: PageItem[]) => items.map((item) => item.id);

  it("moves a page forward", () => {
    expect(order(movePage(pages, "p1", "p3"))).toEqual(["p2", "p3", "p1", "p4", "p5"]);
  });

  it("moves a page backward", () => {
    expect(order(movePage(pages, "p4", "p2"))).toEqual(["p1", "p4", "p2", "p3", "p5"]);
  });

  it("does nothing when a page is dropped on itself or on a stranger", () => {
    expect(movePage(pages, "p2", "p2")).toBe(pages);
    expect(movePage(pages, "p2", "gone")).toBe(pages);
  });
});

describe("removePages and restorePages", () => {
  it("reports what it removed, with where it was", () => {
    const { pages: left, removed } = removePages(pages, new Set(["p2", "p4"]));
    expect(left.map((item) => item.id)).toEqual(["p1", "p3", "p5"]);
    expect(removed.map((entry) => entry.index)).toEqual([1, 3]);
  });

  it("returns the same array when nothing matched", () => {
    const result = removePages(pages, new Set(["gone"]));
    expect(result.pages).toBe(pages);
    expect(result.removed).toEqual([]);
  });

  it("puts a scattered removal back exactly where it was", () => {
    const { pages: left, removed } = removePages(pages, new Set(["p1", "p3", "p5"]));
    expect(restorePages(left, removed).map((item) => item.id)).toEqual(
      pages.map((item) => item.id),
    );
  });

  it("puts a whole-list removal back in order", () => {
    const { pages: left, removed } = removePages(pages, new Set(pages.map((p) => p.id)));
    expect(left).toEqual([]);
    expect(restorePages(left, removed).map((item) => item.id)).toEqual(
      pages.map((item) => item.id),
    );
  });

  it("appends rather than losing pages when the list has since shrunk", () => {
    const { removed } = removePages(pages, new Set(["p5"]));
    const restored = restorePages([pages[0]], removed);
    expect(restored.map((item) => item.id)).toEqual(["p1", "p5"]);
  });

  it("restores correctly however the removed entries are ordered", () => {
    const { pages: left, removed } = removePages(pages, new Set(["p2", "p4"]));
    const reversed = [...removed].reverse();
    expect(restorePages(left, reversed).map((item) => item.id)).toEqual(
      pages.map((item) => item.id),
    );
  });
});

describe("cropPages", () => {
  const target = new Set(["p1"]);

  it("crops only the pages named", () => {
    const result = cropPages(pages, target, { x: 0, y: 0, width: 0.5, height: 0.5 });
    expect(result[0].crop).toBeDefined();
    expect(result[1].crop).toBeUndefined();
  });

  it("scales the fraction to each page's own size", () => {
    const [cropped] = cropPages(
      [page("p1", { width: 400, height: 600 })],
      target,
      { x: 0, y: 0, width: 0.5, height: 0.5 },
    );
    expect(cropped.crop).toEqual({ x: 0, y: 300, width: 200, height: 300 });
  });

  it("applies one drag to pages of different sizes", () => {
    const mixed = [
      page("p1", { width: 400, height: 600 }),
      page("p1b", { width: 800, height: 1200 }),
    ];
    const fraction = { x: 0, y: 0, width: 0.5, height: 0.5 };
    const result = cropPages(mixed, new Set(["p1", "p1b"]), fraction);
    expect(result[0].crop!.width).toBe(200);
    expect(result[1].crop!.width).toBe(400);
  });

  it("survives a turned page, keeping the crop inside the media box", () => {
    const turned = [page("p1", { turn: 90 })];
    const [cropped] = cropPages(turned, target, {
      x: 0,
      y: 0,
      width: 0.5,
      height: 0.5,
    });
    expect(cropped.crop!.x).toBeGreaterThanOrEqual(0);
    expect(cropped.crop!.y).toBeGreaterThanOrEqual(0);
    expect(cropped.crop!.x + cropped.crop!.width).toBeLessThanOrEqual(400);
    expect(cropped.crop!.y + cropped.crop!.height).toBeLessThanOrEqual(600);
  });

  it("keeps a full-page crop the size of the page at any rotation", () => {
    for (const rotation of [0, 90, 180, 270]) {
      const [cropped] = cropPages([page("p1", { rotation })], target, {
        x: 0,
        y: 0,
        width: 1,
        height: 1,
      });
      expect(cropped.crop).toEqual({ x: 0, y: 0, width: 400, height: 600 });
    }
  });
});

describe("clearCrop", () => {
  it("removes the crop from the pages named and leaves the others", () => {
    const cropped = cropPages(pages, new Set(["p1", "p2"]), {
      x: 0,
      y: 0,
      width: 0.5,
      height: 0.5,
    });
    const result = clearCrop(cropped, new Set(["p1"]));
    expect(result[0].crop).toBeUndefined();
    expect(result[1].crop).toBeDefined();
  });
});
