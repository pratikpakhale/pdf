import { describe, expect, it } from "vitest";
import {
  DEFAULT_NUMBERING,
  DEFAULT_OUTPUT,
  KNOWN_INTENTS,
  defaultsFor,
  finishFor,
  labelFor,
  outputCount,
  planOutputs,
  presentSources,
  searchableApplies,
  sourceLabel,
  squeezeFor,
  withFormat,
  type OutputConfig,
} from "./plan";
import type { PageItem, SourceDoc } from "./types";

function doc(id: string, name: string): SourceDoc {
  return { id, name };
}

function page(id: string, docId: string, pageIndex: number): PageItem {
  return { id, docId, pageIndex, turn: 0, width: 400, height: 600, rotation: 0 };
}

const config = (patch: Partial<OutputConfig> = {}): OutputConfig => ({
  ...DEFAULT_OUTPUT,
  ...patch,
});

describe("defaultsFor", () => {
  it("returns the plain defaults for no intent and for an unknown one", () => {
    expect(defaultsFor()).toEqual(DEFAULT_OUTPUT);
    expect(defaultsFor("nonsense")).toEqual(DEFAULT_OUTPUT);
  });

  it.each(KNOWN_INTENTS)("produces a complete config for %s", (intent) => {
    const result = defaultsFor(intent);
    for (const key of Object.keys(DEFAULT_OUTPUT)) {
      expect(result).toHaveProperty(key);
    }
  });

  it("starts each finishing intent with its feature on", () => {
    expect(defaultsFor("split").split).toBe("page");
    expect(defaultsFor("compress").quality).toBe("balanced");
    expect(defaultsFor("images").format).toBe("jpg");
    expect(defaultsFor("numbers").numbers).toEqual(DEFAULT_NUMBERING);
    expect(defaultsFor("watermark").watermark).toBe("");
    expect(defaultsFor("protect").password).toBe("");
    expect(defaultsFor("searchable").searchable).toBe(true);
  });

  it("leaves the page-shaping intents at the defaults", () => {
    for (const intent of ["merge", "organize", "rotate", "crop", "images-in"]) {
      expect(defaultsFor(intent)).toEqual(DEFAULT_OUTPUT);
    }
  });
});

describe("withFormat", () => {
  it("gives images a quality, since original has no meaning for them", () => {
    expect(withFormat(config(), "jpg").quality).toBe("light");
  });

  it("keeps an already-chosen quality", () => {
    expect(withFormat(config({ quality: "extreme" }), "png").quality).toBe("extreme");
  });

  it("does not touch quality when staying on PDF", () => {
    expect(withFormat(config(), "pdf").quality).toBe("original");
  });
});

describe("sourceLabel", () => {
  it("letters the first 26 sources and numbers the rest", () => {
    expect(sourceLabel(0)).toBe("A");
    expect(sourceLabel(25)).toBe("Z");
    expect(sourceLabel(26)).toBe("#27");
  });
});

describe("presentSources", () => {
  const docs = [doc("d1", "a.pdf"), doc("d2", "b.pdf"), doc("d3", "c.pdf")];
  const pages = [page("p1", "d1", 0), page("p2", "d3", 0)];

  it("keeps only the sources still holding a page, in workspace order", () => {
    expect(presentSources(docs, pages).map((doc) => doc.id)).toEqual(["d1", "d3"]);
  });

  it("drops every source once the last page goes", () => {
    expect(presentSources(docs, [])).toEqual([]);
  });

  it("takes a source back once its pages are restored", () => {
    expect(presentSources(docs, [...pages, page("p3", "d2", 0)]).map((doc) => doc.id)).toEqual([
      "d1",
      "d2",
      "d3",
    ]);
  });
});

describe("labelFor", () => {
  const docs = [doc("d1", "a.pdf"), doc("d2", "b.pdf")];

  it("labels nothing when there is only one source", () => {
    expect(labelFor([docs[0]], "d1")).toBeNull();
  });

  it("labels by position once there are several", () => {
    expect(labelFor(docs, "d1")).toBe("A");
    expect(labelFor(docs, "d2")).toBe("B");
  });

  it("returns null for a source that is gone", () => {
    expect(labelFor(docs, "d9")).toBeNull();
  });
});

describe("planOutputs", () => {
  const docs = [doc("d1", "report.pdf"), doc("d2", "notes.pdf")];
  const pages = [
    page("p1", "d1", 0),
    page("p2", "d1", 1),
    page("p3", "d2", 0),
    page("p4", "d2", 1),
    page("p5", "d2", 2),
  ];

  it("plans nothing when there are no pages", () => {
    expect(planOutputs([], docs, config())).toEqual([]);
  });

  it("names a single output after the only source", () => {
    const groups = planOutputs(pages.slice(0, 2), [docs[0]], config());
    expect(groups).toHaveLength(1);
    expect(groups[0].stem).toBe("report");
  });

  it("falls back to a neutral name when several sources are merged", () => {
    expect(planOutputs(pages, docs, config())[0].stem).toBe("pages");
  });

  it("strips the extension of an image source, which is a source like any other", () => {
    const shot = [doc("d9", "photo.JPG")];
    const only = [page("p9", "d9", 0)];
    expect(planOutputs(only, shot, config())[0].stem).toBe("photo");
    expect(planOutputs(only, shot, config({ split: "source" }))[0].stem).toBe("photo");
  });

  it("pads per-page names to a fixed width", () => {
    const many = Array.from({ length: 12 }, (_, index) => page(`p${index}`, "d1", index));
    const groups = planOutputs(many, [docs[0]], config({ split: "page" }));
    expect(groups).toHaveLength(12);
    expect(groups[0].stem).toBe("report-01");
    expect(groups[11].stem).toBe("report-12");
  });

  it("splits by source and keeps each source's pages together", () => {
    const groups = planOutputs(pages, docs, config({ split: "source" }));
    expect(groups.map((group) => group.stem)).toEqual(["report", "notes"]);
    expect(groups[0].refs).toHaveLength(2);
    expect(groups[1].refs).toHaveLength(3);
  });

  it("drops sources with no pages left", () => {
    const remaining = pages.filter((item) => item.docId === "d2");
    const groups = planOutputs(remaining, docs, config({ split: "source" }));
    expect(groups.map((group) => group.stem)).toEqual(["notes"]);
  });

  it("names the merge after the one source still holding pages", () => {
    const remaining = pages.filter((item) => item.docId === "d2");
    expect(planOutputs(remaining, docs, config())[0].stem).toBe("notes");
  });

  it("numbers outputs whose sources share a name, so none overwrites another", () => {
    const twins = [doc("d1", "scan.pdf"), doc("d2", "scan.pdf"), doc("d3", "SCAN.pdf")];
    const spread = [page("p1", "d1", 0), page("p2", "d2", 0), page("p3", "d3", 0)];
    const groups = planOutputs(spread, twins, config({ split: "source" }));
    expect(groups.map((group) => group.stem)).toEqual(["scan", "scan-2", "SCAN-3"]);
  });

  it("batches every n pages and names each batch by its range", () => {
    const groups = planOutputs(pages, docs, config({ split: "every", every: 2 }));
    expect(groups.map((group) => group.stem)).toEqual([
      "pages-1-2",
      "pages-3-4",
      "pages-5-5",
    ]);
    expect(groups.flatMap((group) => group.refs)).toHaveLength(pages.length);
  });

  it("treats a batch size below one as one", () => {
    const groups = planOutputs(pages, docs, config({ split: "every", every: 0 }));
    expect(groups).toHaveLength(pages.length);
  });

  it("ignores the split when the output is images", () => {
    const groups = planOutputs(pages, docs, config({ format: "jpg", split: "page" }));
    expect(groups).toHaveLength(1);
    expect(groups[0].refs).toHaveLength(pages.length);
  });

  it("carries each page's turn and crop into its ref", () => {
    const cropped: PageItem = {
      ...page("p9", "d1", 3),
      turn: 90,
      crop: { x: 1, y: 2, width: 3, height: 4 },
    };
    const [group] = planOutputs([cropped], [docs[0]], config());
    expect(group.refs[0]).toEqual({
      docId: "d1",
      pageIndex: 3,
      turn: 90,
      crop: { x: 1, y: 2, width: 3, height: 4 },
    });
  });

  it("keeps the page order it was given", () => {
    const reordered = [pages[4], pages[0], pages[2]];
    const [group] = planOutputs(reordered, docs, config());
    expect(group.refs.map((ref) => ref.pageIndex)).toEqual([2, 0, 0]);
    expect(group.refs.map((ref) => ref.docId)).toEqual(["d2", "d1", "d2"]);
  });
});

describe("outputCount", () => {
  const docs = [doc("d1", "report.pdf")];
  const pages = [page("p1", "d1", 0), page("p2", "d1", 1), page("p3", "d1", 2)];

  it("counts one file per group for PDFs", () => {
    const settings = config({ split: "page" });
    expect(outputCount(planOutputs(pages, docs, settings), pages, settings)).toBe(3);
  });

  it("counts one file per page for images", () => {
    const settings = config({ format: "png", quality: "light" });
    expect(outputCount(planOutputs(pages, docs, settings), pages, settings)).toBe(3);
  });

  it("never promises more files than the plan will produce", () => {
    const two = [doc("d1", "a.pdf"), doc("d2", "b.pdf")];
    const onlyFirst = [page("p1", "d1", 0)];
    const settings = config({ split: "source" });
    const groups = planOutputs(onlyFirst, two, settings);
    expect(outputCount(groups, onlyFirst, settings)).toBe(groups.length);
  });
});

describe("what a config actually applies", () => {
  const decorated = config({
    numbers: DEFAULT_NUMBERING,
    watermark: "DRAFT",
    password: "hunter2",
    searchable: true,
  });

  it("applies stamps and encryption to PDFs", () => {
    expect(finishFor(decorated)).toEqual({
      numbers: DEFAULT_NUMBERING,
      watermark: "DRAFT",
      password: "hunter2",
    });
    expect(searchableApplies(decorated)).toBe(true);
  });

  it("applies none of them to images, without discarding the settings", () => {
    const asImages = withFormat(decorated, "jpg");
    expect(finishFor(asImages)).toBeNull();
    expect(searchableApplies(asImages)).toBe(false);
    expect(withFormat(asImages, "pdf").password).toBe("hunter2");
  });

  it("treats an empty watermark or password as nothing to apply", () => {
    const blank = config({ watermark: "", password: "" });
    expect(finishFor(blank)).toEqual({
      numbers: undefined,
      watermark: undefined,
      password: undefined,
    });
  });
});

describe("squeezeFor", () => {
  it("is null only when pages pass through untouched", () => {
    expect(squeezeFor(config())).toBeNull();
    expect(squeezeFor(config({ quality: "balanced" }))).toBe("balanced");
  });
});
