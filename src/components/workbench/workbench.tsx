"use client";

import { useEffect } from "react";
import { Dropzone } from "@/components/dropzone";
import { CropStage } from "@/components/workbench/crop-stage";
import { DropTarget } from "@/components/workbench/drop-target";
import { ExportBar } from "@/components/workbench/export-bar";
import { LockedFiles } from "@/components/workbench/locked-files";
import { PageGrid } from "@/components/workbench/page-grid";
import { SourceLegend } from "@/components/workbench/source-legend";
import { WorkbenchToolbar } from "@/components/workbench/workbench-toolbar";
import { useNotices } from "@/lib/workspace/notices";
import { statusFor } from "@/lib/workspace/progress";
import { useWorkspace } from "@/lib/workspace/store";

export function Workbench({ intent }: { intent?: string }) {
  const hasContent = useWorkspace(
    (state) => state.pages.length > 0 || state.locked.length > 0,
  );
  const status = useWorkspace((state) => statusFor(state.mode));
  const ingest = useWorkspace((state) => state.ingest);
  const claimHandoff = useWorkspace((state) => state.claimHandoff);

  useNotices();

  // The workspace outlives this component, so leaving the route and coming
  // back keeps the pages. Only Clear releases them.
  useEffect(() => {
    claimHandoff(intent);
  }, [claimHandoff, intent]);

  return (
    <main className="flex flex-1 flex-col">
      <WorkbenchToolbar />

      {hasContent ? (
        <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-6">
          <LockedFiles />
          <PageGrid />
          <SourceLegend />
        </div>
      ) : (
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
          <Dropzone onFiles={(files) => void ingest(files)} />
          {status && (
            <p className="readout mt-5 text-center text-[13px] text-ink-muted">{status}</p>
          )}
        </div>
      )}

      <CropStage />
      <ExportBar />
      <DropTarget />
    </main>
  );
}
