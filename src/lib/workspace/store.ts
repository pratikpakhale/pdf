"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { closeAllDocuments, closeDocument, openDocument } from "@/lib/pdf/documents";
import { deliver } from "@/lib/pdf/download";
import { engine } from "@/lib/pdf/engine";
import { runExport, type ExportOutcome, type ExportProgress } from "@/lib/pdf/export";
import type { Box } from "@/lib/pdf/geometry";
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
  type RemovedPage,
  type Selection,
} from "@/lib/pdf/pages";
import {
  baseNameFor,
  defaultsFor,
  labelFor,
  outputCount,
  planOutputs,
  presentSources,
  type OutputConfig,
} from "@/lib/pdf/plan";
import { Cancelled } from "@/lib/pdf/rasterize";
import type { PageItem, SourceDoc } from "@/lib/pdf/types";
import { collect, imageKind, usableFiles } from "@/lib/intake";
import { formatBytes, formatDelta } from "@/lib/format";

export type LockedFileEntry = { key: string; name: string; bytes: Uint8Array };

/**
 * What the workspace is doing. Only one of these can be true at a time, which
 * is the whole point: an export cannot start mid-intake, and a crop cannot be
 * drawn over a workspace that is busy rewriting its own pages.
 */
export type Mode =
  | { kind: "idle" }
  | { kind: "ingesting"; file: string; done: number; total: number }
  | { kind: "exporting"; progress: ExportProgress | null }
  | { kind: "cropping" };

export type Notice =
  | { kind: "removed"; count: number; restore: () => void }
  | { kind: "saved"; message: string; detail?: string }
  | { kind: "failed"; message: string; detail?: string }
  | { kind: "cancelled" };

export type WorkspaceState = {
  docs: SourceDoc[];
  pages: PageItem[];
  selection: Selection;
  locked: LockedFileEntry[];
  config: OutputConfig;
  mode: Mode;
  /** Bumped whenever the workspace is emptied, so in-flight work can tell. */
  epoch: number;

  /** Takes whatever was dropped or chosen and keeps only what it can open. */
  ingest: (files: FileList | File[] | null) => Promise<void>;
  /** Takes the intent and any files the landing page left behind, once. */
  claimHandoff: (intent?: string) => void;
  unlock: (key: string, password: string) => Promise<boolean>;
  dismissLocked: (key: string) => void;

  togglePage: (id: string, additive: boolean) => void;
  selectAllPages: () => void;
  clearSelection: () => void;
  rotate: (ids: Iterable<string>, degrees: number) => void;
  rotateSelection: (degrees: number) => void;
  remove: (ids: Iterable<string>) => void;
  removeSelection: () => void;
  reorder: (activeId: string, overId: string) => void;

  startCropping: () => void;
  applyCrop: (fraction: Box) => void;
  dropCrop: () => void;
  stopCropping: () => void;

  setConfig: (next: OutputConfig) => void;
  startExport: () => Promise<void>;
  cancelExport: () => void;

  clear: () => void;

  notice: Notice | null;
  clearNotice: () => void;
};

let abort: AbortController | null = null;
let lockedKeys = 0;
let pageIds = 0;

/**
 * Pages may be edited while idle or cropping. Mid-ingest and mid-export they
 * may not: the export planned its outputs from the pages as they stood when it
 * started, so an edit accepted now would show in the grid and never in the
 * file.
 */
function editable(mode: Mode) {
  return mode.kind === "idle" || mode.kind === "cropping";
}

function busyWith(mode: Mode) {
  if (mode.kind === "ingesting") return "Still reading the last batch";
  if (mode.kind === "exporting") return "An export is running";
  return "Finish the crop first";
}

function newPageId() {
  pageIds += 1;
  return `p${pageIds}`;
}

function toPageItems(docId: string, specs: Array<{ width: number; height: number; rotation: number }>) {
  return specs.map((spec, index) => ({
    id: newPageId(),
    docId,
    pageIndex: index,
    turn: 0,
    width: spec.width,
    height: spec.height,
    rotation: spec.rotation,
  }));
}

export const useWorkspace = create<WorkspaceState>((set, get) => ({
  docs: [],
  pages: [],
  selection: EMPTY_SELECTION,
  locked: [],
  config: defaultsFor(),
  mode: { kind: "idle" },
  epoch: 0,
  notice: null,

  clearNotice: () => set({ notice: null }),

  claimHandoff: (intent) => {
    set({ config: defaultsFor(intent) });
    const handed = collect();
    if (handed.length > 0) void get().ingest(handed);
  },

  ingest: async (incoming) => {
    const offered = incoming ? [...incoming] : [];
    const files = usableFiles(offered);
    if (files.length === 0) {
      if (offered.length > 0) {
        set({
          notice: {
            kind: "failed",
            message:
              offered.length === 1
                ? `${offered[0].name} is not a PDF or an image`
                : "None of those are PDFs or images",
          },
        });
      }
      return;
    }

    const { mode, epoch } = get();
    if (mode.kind !== "idle") {
      set({
        notice: {
          kind: "failed",
          message: busyWith(mode),
          detail: "Add these once it settles",
        },
      });
      return;
    }

    set({ mode: { kind: "ingesting", file: files[0].name, done: 0, total: files.length } });

    try {
      for (const [index, file] of files.entries()) {
        if (get().epoch !== epoch) return;
        set({
          mode: { kind: "ingesting", file: file.name, done: index, total: files.length },
        });

        // One unreadable file must not take the rest of the batch with it.
        try {
          let bytes: Uint8Array = new Uint8Array(await file.arrayBuffer());
          const kind = imageKind(file);
          if (kind) {
            try {
              bytes = await engine().pdfFromImage(bytes, kind);
            } catch {
              set({
                notice: { kind: "failed", message: `${file.name} is not an image this can read` },
              });
              continue;
            }
          }

          const result = await openDocument(bytes);
          if (get().epoch !== epoch) {
            if (result.ok) void closeDocument(result.docId);
            return;
          }

          if (result.ok) {
            set((state) => ({
              docs: [...state.docs, { id: result.docId, name: file.name }],
              pages: [...state.pages, ...toPageItems(result.docId, result.pages)],
            }));
          } else if (result.reason === "password") {
            lockedKeys += 1;
            set((state) => ({
              locked: [...state.locked, { key: `l${lockedKeys}`, name: file.name, bytes }],
            }));
          } else {
            set({ notice: { kind: "failed", message: `${file.name} could not be opened` } });
          }
        } catch (error) {
          if (get().epoch !== epoch) return;
          set({
            notice: {
              kind: "failed",
              message: `${file.name} could not be read`,
              detail: describe(error),
            },
          });
        }
      }
    } finally {
      if (get().epoch === epoch) set({ mode: { kind: "idle" } });
    }
  },

  unlock: async (key, password) => {
    const state = get();
    const entry = state.locked.find((item) => item.key === key);
    if (!entry) return false;
    if (!editable(state.mode)) {
      set({
        notice: { kind: "failed", message: "Still working", detail: "Unlock this once it settles" },
      });
      return true;
    }

    const epoch = state.epoch;
    const result = await openDocument(entry.bytes, password);
    if (get().epoch !== epoch) {
      if (result.ok) void closeDocument(result.docId);
      return false;
    }

    if (!result.ok) {
      if (result.reason === "damaged") {
        set((state) => ({
          locked: state.locked.filter((item) => item.key !== key),
          notice: { kind: "failed", message: `${entry.name} is damaged and cannot be opened` },
        }));
        return true;
      }
      return false;
    }

    set((state) => ({
      docs: [...state.docs, { id: result.docId, name: entry.name }],
      pages: [...state.pages, ...toPageItems(result.docId, result.pages)],
      locked: state.locked.filter((item) => item.key !== key),
    }));
    return true;
  },

  dismissLocked: (key) =>
    set((state) => ({ locked: state.locked.filter((item) => item.key !== key) })),

  togglePage: (id, additive) =>
    set((state) => ({ selection: selectPage(state.pages, state.selection, id, additive) })),

  selectAllPages: () => set((state) => ({ selection: selectAll(state.pages) })),

  clearSelection: () => set({ selection: EMPTY_SELECTION }),

  rotate: (ids, degrees) =>
    set((state) =>
      editable(state.mode)
        ? { pages: rotatePages(state.pages, new Set(ids), degrees) }
        : {},
    ),

  rotateSelection: (degrees) => get().rotate(get().selection.ids, degrees),

  removeSelection: () => get().remove(get().selection.ids),

  remove: (ids) => {
    const state = get();
    if (!editable(state.mode)) return;
    const target = new Set(ids);
    const { pages, removed } = removePages(state.pages, target);
    if (removed.length === 0) return;

    const epoch = state.epoch;
    set({
      pages,
      selection: pruneSelection(state.selection, pages),
      mode: state.mode.kind === "cropping" ? { kind: "idle" } : state.mode,
      notice: {
        kind: "removed",
        count: removed.length,
        restore: () => restore(epoch, removed),
      },
    });
  },

  reorder: (activeId, overId) =>
    set((state) =>
      editable(state.mode) ? { pages: movePage(state.pages, activeId, overId) } : {},
    ),

  startCropping: () =>
    set((state) =>
      state.mode.kind === "idle" && state.selection.ids.size > 0
        ? { mode: { kind: "cropping" } }
        : {},
    ),

  applyCrop: (fraction) =>
    set((state) =>
      state.mode.kind === "cropping"
        ? {
            pages: cropPages(state.pages, state.selection.ids, fraction),
            mode: { kind: "idle" },
          }
        : {},
    ),

  dropCrop: () =>
    set((state) =>
      state.mode.kind === "cropping"
        ? { pages: clearCrop(state.pages, state.selection.ids), mode: { kind: "idle" } }
        : {},
    ),

  stopCropping: () =>
    set((state) => (state.mode.kind === "cropping" ? { mode: { kind: "idle" } } : {})),

  setConfig: (next) => set({ config: next }),

  startExport: async () => {
    const state = get();
    if (state.mode.kind !== "idle" || state.pages.length === 0) return;

    const groups = planOutputs(state.pages, state.docs, state.config);
    if (groups.length === 0) return;

    const epoch = state.epoch;
    const base = baseNameFor(presentSources(state.docs, state.pages));
    // Only this invocation may retire its own controller — a later export can
    // already have installed its own by the time this one unwinds.
    const controller = new AbortController();
    abort = controller;
    const release = () => {
      if (abort === controller) abort = null;
    };
    set({ mode: { kind: "exporting", progress: null } });

    let outcome: ExportOutcome | null = null;
    try {
      outcome = await runExport(groups, state.config, {
        signal: controller.signal,
        onProgress: (progress) => {
          if (get().epoch === epoch) set({ mode: { kind: "exporting", progress } });
        },
      });
    } catch (error) {
      release();
      if (get().epoch === epoch) {
        set({
          mode: { kind: "idle" },
          notice:
            error instanceof Cancelled
              ? { kind: "cancelled" }
              : { kind: "failed", message: "Export failed", detail: describe(error) },
        });
      }
      return;
    }

    release();
    if (get().epoch !== epoch) return;

    if (outcome.files.length > 0) await deliver(outcome.files, base);
    set({ mode: { kind: "idle" }, notice: noticeFor(outcome, state.config) });
  },

  cancelExport: () => abort?.abort(),

  /**
   * Empties the workspace and releases what it was holding. The epoch bump is
   * what tells anything still in flight that the workspace it started against
   * is gone.
   */
  clear: () => {
    abort?.abort();
    abort = null;
    void closeAllDocuments();
    set((state) => ({
      docs: [],
      pages: [],
      locked: [],
      selection: EMPTY_SELECTION,
      mode: { kind: "idle" },
      notice: null,
      epoch: state.epoch + 1,
    }));
  },
}));

/** Undo is only meaningful for the workspace the pages were removed from. */
function restore(epoch: number, removed: RemovedPage[]) {
  useWorkspace.setState((state) =>
    state.epoch === epoch ? { pages: restorePages(state.pages, removed) } : {},
  );
}

function noticeFor(outcome: ExportOutcome, config: OutputConfig): Notice {
  if (outcome.files.length === 0) {
    return {
      kind: "failed",
      message: "Nothing could be exported",
      detail: outcome.failures[0]?.message,
    };
  }
  return {
    kind: "saved",
    message:
      outcome.files.length === 1
        ? `Saved ${outcome.files[0].name}`
        : `Saved ${outcome.files.length} files`,
    detail: summarize(outcome, config),
  };
}

function summarize(outcome: ExportOutcome, config: OutputConfig) {
  const size =
    config.quality === "original"
      ? formatBytes(outcome.finalBytes)
      : `${formatBytes(outcome.finalBytes)} — ${formatDelta(outcome.originalBytes, outcome.finalBytes)}`;
  return outcome.failures.length > 0
    ? `${size} · ${outcome.failures.length} could not be made`
    : size;
}

function describe(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong";
}

export function useOutputCount() {
  const pages = useWorkspace((state) => state.pages);
  const docs = useWorkspace((state) => state.docs);
  const config = useWorkspace((state) => state.config);
  return useMemo(
    () => outputCount(planOutputs(pages, docs, config), pages, config),
    [pages, docs, config],
  );
}

/** Whether the grid will accept page edits right now. */
export function useEditable() {
  return useWorkspace((state) => editable(state.mode));
}

export function usePageSelected(id: string) {
  return useWorkspace((state) => state.selection.ids.has(id));
}

/** The sources the grid is actually showing pages of. */
export function usePresentSources() {
  const docs = useWorkspace((state) => state.docs);
  const pages = useWorkspace((state) => state.pages);
  return useMemo(() => presentSources(docs, pages), [docs, pages]);
}

export function useSourceLabel(docId: string) {
  const present = usePresentSources();
  return useMemo(() => labelFor(present, docId), [present, docId]);
}
