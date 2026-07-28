"use client";

import { Crop, FilePlus2, RotateCcw, RotateCw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ACCEPT } from "@/lib/intake";
import { usePresentSources, useWorkspace } from "@/lib/workspace/store";
import { isWorking } from "@/lib/workspace/progress";

export function WorkbenchToolbar() {
  const docCount = usePresentSources().length;
  const pageCount = useWorkspace((state) => state.pages.length);
  const selectedCount = useWorkspace((state) => state.selection.ids.size);
  const mode = useWorkspace((state) => state.mode);

  const ingest = useWorkspace((state) => state.ingest);
  const rotateSelection = useWorkspace((state) => state.rotateSelection);
  const removeSelection = useWorkspace((state) => state.removeSelection);
  const selectAllPages = useWorkspace((state) => state.selectAllPages);
  const clearSelection = useWorkspace((state) => state.clearSelection);
  const startCropping = useWorkspace((state) => state.startCropping);
  const clear = useWorkspace((state) => state.clear);

  const working = isWorking(mode);
  const hasPages = pageCount > 0;

  return (
    <div className="sticky top-11 z-30 border-b border-line bg-surface/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
        <p className="etch text-ink-soft">
          {hasPages
            ? `${docCount} ${docCount === 1 ? "file" : "files"} · ${pageCount} pages`
            : "Nothing loaded"}
        </p>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {selectedCount > 0 ? (
            <>
              <span className="readout mr-1 text-[12px] text-ink">
                {selectedCount} selected
              </span>
              <Button
                variant="quiet"
                size="sm"
                disabled={working}
                onClick={() => rotateSelection(-90)}
              >
                <RotateCcw className="size-3.5" strokeWidth={1.75} />
                Left
              </Button>
              <Button
                variant="quiet"
                size="sm"
                disabled={working}
                onClick={() => rotateSelection(90)}
              >
                <RotateCw className="size-3.5" strokeWidth={1.75} />
                Right
              </Button>
              <Button variant="quiet" size="sm" disabled={working} onClick={startCropping}>
                <Crop className="size-3.5" strokeWidth={1.75} />
                Crop
              </Button>
              <Button variant="danger" size="sm" disabled={working} onClick={removeSelection}>
                <Trash2 className="size-3.5" strokeWidth={1.75} />
                Remove
              </Button>
              <Button variant="quiet" size="sm" onClick={clearSelection}>
                <X className="size-3.5" strokeWidth={1.75} />
                Deselect
              </Button>
            </>
          ) : (
            hasPages && (
              <Button variant="quiet" size="sm" onClick={selectAllPages}>
                Select all
              </Button>
            )
          )}

          <label className="inline-flex">
            <input
              type="file"
              accept={ACCEPT}
              multiple
              disabled={working}
              className="sr-only"
              onChange={(event) => {
                void ingest(event.target.files);
                event.target.value = "";
              }}
            />
            <span
              className={
                working
                  ? "inline-flex h-8 cursor-not-allowed items-center gap-1.5 rounded-full border border-line bg-panel px-3 text-[13px] font-medium text-ink-faint"
                  : "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line-strong bg-panel px-3 text-[13px] font-medium text-ink transition-colors hover:border-ink"
              }
            >
              <FilePlus2 className="size-3.5" strokeWidth={1.75} />
              Add
            </span>
          </label>

          {hasPages && (
            <Button variant="quiet" size="sm" disabled={working} onClick={clear}>
              Clear
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
