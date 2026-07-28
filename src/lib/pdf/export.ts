import { engine } from "./engine";
import { readPages } from "./ocr";
import { finishFor, searchableApplies, squeezeFor, type OutputConfig, type OutputGroup } from "./plan";
import { Cancelled, OCR_DPI, SQUEEZE, renderPages, throwIfCancelled } from "./rasterize";
import { hasFinish } from "./types";

export type ExportPhase =
  | "assembling"
  | "compressing"
  | "rendering"
  | "reading"
  | "finishing";

export type ExportProgress = {
  phase: ExportPhase;
  /** Pages finished within the current phase, and how many there are. */
  done: number;
  total: number;
  group: number;
  groupCount: number;
};

export type ExportedFile = { name: string; bytes: Uint8Array; type: string };

export type ExportOutcome = {
  files: ExportedFile[];
  failures: Array<{ name: string; message: string }>;
  originalBytes: number;
  finalBytes: number;
};

type Options = {
  signal?: AbortSignal;
  onProgress?: (progress: ExportProgress) => void;
};

const IMAGE_TYPES = { jpg: "image/jpeg", png: "image/png" } as const;

/**
 * One group at a time, so peak memory is a single output rather than every
 * output at once. A group that fails is reported and the rest still run —
 * cancellation is the one thing that stops the whole run.
 */
export async function runExport(
  groups: OutputGroup[],
  config: OutputConfig,
  { signal, onProgress }: Options = {},
): Promise<ExportOutcome> {
  if (config.format !== "pdf") return exportImages(groups, config, { signal, onProgress });

  const files: ExportedFile[] = [];
  const failures: ExportOutcome["failures"] = [];
  let originalBytes = 0;
  let finalBytes = 0;

  const preset = squeezeFor(config);
  const finish = finishFor(config);
  const searchable = searchableApplies(config);

  for (const [index, group] of groups.entries()) {
    const report = (phase: ExportPhase, done: number, total: number) =>
      onProgress?.({ phase, done, total, group: index + 1, groupCount: groups.length });

    try {
      throwIfCancelled(signal);
      report("assembling", 0, group.refs.length);
      let bytes = await engine().assemble(group.refs);
      originalBytes += bytes.length;

      if (preset) {
        const plates = await renderPages(
          bytes,
          { ...SQUEEZE[preset], type: "image/jpeg", signal },
          (done, total) => report("compressing", done, total),
        );
        bytes = await engine().buildFromPlates(plates);
      }

      if (searchable) {
        const plates = await renderPages(
          bytes,
          { dpi: OCR_DPI, type: "image/png", signal },
          (done, total) => report("rendering", done, total),
        );
        const layers = await readPages(
          plates,
          (done, total) => report("reading", done, total),
          signal,
        );
        bytes = await engine().applyTextLayer(bytes, layers);
      }

      if (finish && hasFinish(finish)) {
        report("finishing", 0, 1);
        bytes = await engine().finalize(bytes, finish);
      }

      finalBytes += bytes.length;
      files.push({ name: `${group.stem}.pdf`, bytes, type: "application/pdf" });
    } catch (error) {
      if (error instanceof Cancelled || signal?.aborted) throw new Cancelled();
      failures.push({ name: `${group.stem}.pdf`, message: describe(error) });
    }
  }

  return { files, failures, originalBytes, finalBytes };
}

async function exportImages(
  groups: OutputGroup[],
  config: OutputConfig,
  { signal, onProgress }: Options,
): Promise<ExportOutcome> {
  const format = config.format as "jpg" | "png";
  const type = IMAGE_TYPES[format];
  const preset = squeezeFor(config) ?? "light";

  throwIfCancelled(signal);
  onProgress?.({
    phase: "assembling",
    done: 0,
    total: groups[0].refs.length,
    group: 1,
    groupCount: 1,
  });

  const assembled = await engine().assemble(groups[0].refs);
  const plates = await renderPages(
    assembled,
    { ...SQUEEZE[preset], type, signal },
    (done, total) =>
      onProgress?.({ phase: "rendering", done, total, group: 1, groupCount: 1 }),
  );

  const width = String(plates.length).length;
  const base = groups[0].stem;
  const files = plates.map((plate, index) => ({
    name: `${base}-${String(index + 1).padStart(width, "0")}.${format}`,
    bytes: plate.bytes,
    type,
  }));

  return {
    files,
    failures: [],
    originalBytes: assembled.length,
    finalBytes: files.reduce((sum, file) => sum + file.bytes.length, 0),
  };
}

function describe(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong";
}
