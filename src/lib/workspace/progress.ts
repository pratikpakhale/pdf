import type { ExportPhase, ExportProgress } from "@/lib/pdf/export";
import type { Mode } from "./store";

// Typed against ExportPhase so a new phase cannot ship without its wording.
const PHRASE: Record<ExportPhase, string> = {
  assembling: "Assembling",
  compressing: "Compressing page",
  rendering: "Preparing page",
  reading: "Reading page",
  finishing: "Finishing",
};

function describeExport(progress: ExportProgress | null) {
  if (!progress) return "Assembling";

  const of =
    progress.groupCount > 1 ? ` — file ${progress.group} of ${progress.groupCount}` : "";
  const phrase = PHRASE[progress.phase];
  const counted =
    progress.phase === "assembling" || progress.phase === "finishing"
      ? phrase
      : `${phrase} ${progress.done} of ${progress.total}`;

  return `${counted}${of}`;
}

/** The one place a mode becomes words. */
export function statusFor(mode: Mode): string | null {
  if (mode.kind === "ingesting") return `Reading ${mode.file}`;
  if (mode.kind === "exporting") return describeExport(mode.progress);
  return null;
}

export function isWorking(mode: Mode) {
  return mode.kind === "ingesting" || mode.kind === "exporting";
}
