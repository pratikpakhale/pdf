"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronDown,
  Download,
  Hash,
  Loader2,
  Lock,
  Plus,
  ScanText,
  SlidersHorizontal,
  Stamp,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SqueezePreset } from "@/lib/pdf/rasterize";
import type { Anchor } from "@/lib/pdf/geometry";
import type { NumberStyle } from "@/lib/pdf/types";
import {
  DEFAULT_NUMBERING,
  withFormat,
  type Format,
  type OutputConfig,
  type Quality,
  type Split,
} from "@/lib/pdf/plan";
import { useWorkspace } from "@/lib/workspace/store";
import { isWorking, statusFor } from "@/lib/workspace/progress";
import { cn } from "@/lib/cn";

const QUALITY_COPY: Record<SqueezePreset, { label: string; note: string }> = {
  light: { label: "Light", note: "Still print-legible" },
  balanced: { label: "Balanced", note: "Sharp on screen" },
  extreme: { label: "Smallest", note: "Fine print softens" },
};

const FORMATS: Array<{ value: Format; label: string }> = [
  { value: "pdf", label: "PDF" },
  { value: "jpg", label: "JPG" },
  { value: "png", label: "PNG" },
];

const SPLITS: Array<{ value: Split; label: string }> = [
  { value: "one", label: "One file" },
  { value: "page", label: "Per page" },
  { value: "source", label: "Per source" },
  { value: "every", label: "Every" },
];

const QUALITIES: Quality[] = ["original", "light", "balanced", "extreme"];

const ANCHORS: Anchor[] = [
  "top-left",
  "top-center",
  "top-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
];

const STYLES: Array<{ value: NumberStyle; label: string }> = [
  { value: "plain", label: "1" },
  { value: "of-total", label: "1 of n" },
  { value: "page-n", label: "Page 1" },
];

function qualityLabel(quality: Quality) {
  return quality === "original" ? "Original" : QUALITY_COPY[quality].label;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="etch mb-2.5 text-ink-soft">{label}</p>
      {children}
    </div>
  );
}

function Segment<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex flex-wrap gap-1 rounded-full bg-line/70 p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-7 rounded-full px-3 text-[13px] font-medium transition-colors",
            value === option.value
              ? "bg-fill text-on-fill"
              : "text-ink-muted hover:text-ink",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Chip({
  on,
  icon: Icon,
  label,
  onClick,
}: {
  on: boolean;
  icon: typeof Hash;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors",
        on
          ? "border-ink bg-fill text-on-fill"
          : "border-line-strong bg-panel text-ink-muted hover:border-ink hover:text-ink",
      )}
    >
      <Icon className="size-3.5" strokeWidth={1.75} />
      {label}
      {on ? (
        <X className="size-3 opacity-60" strokeWidth={2} />
      ) : (
        <Plus className="size-3 opacity-50" strokeWidth={2} />
      )}
    </button>
  );
}

const inputStyle =
  "h-8 rounded-full border border-line-strong bg-panel px-3 text-[13px] text-ink outline-none placeholder:text-ink-faint focus:border-ink";

function AnchorPicker({
  value,
  onChange,
}: {
  value: Anchor;
  onChange: (next: Anchor) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Position"
      className="grid w-[52px] grid-cols-3 gap-px rounded-[3px] border border-line-strong bg-line-strong p-px"
    >
      {ANCHORS.map((anchor) => (
        <button
          key={anchor}
          type="button"
          role="radio"
          aria-checked={value === anchor}
          aria-label={anchor.replace("-", " ")}
          onClick={() => onChange(anchor)}
          className={cn(
            "h-3.5 transition-colors",
            value === anchor ? "bg-fill" : "bg-panel hover:bg-line",
          )}
        />
      ))}
    </div>
  );
}

function Detail({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[6px] bg-line/50 px-3 py-2.5">
      {children}
    </div>
  );
}

export function ExportBar() {
  const [open, setOpen] = useState(true);

  const config = useWorkspace((state) => state.config);
  const setConfig = useWorkspace((state) => state.setConfig);
  const pageCount = useWorkspace((state) => state.pages.length);
  const mode = useWorkspace((state) => state.mode);
  const startExport = useWorkspace((state) => state.startExport);
  const cancelExport = useWorkspace((state) => state.cancelExport);

  if (pageCount === 0) return null;

  const working = isWorking(mode);
  const status = statusFor(mode);
  const exporting = mode.kind === "exporting";
  const isPdf = config.format === "pdf";
  const set = (patch: Partial<OutputConfig>) => setConfig({ ...config, ...patch });

  return (
    <div className="sticky bottom-0 z-40 border-t border-line bg-surface/92 backdrop-blur-md">
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="export-options"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-b border-line"
          >
            <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 py-6 sm:px-6">
              <div className="flex flex-wrap gap-x-12 gap-y-6">
                <Field label="Format">
                  <Segment
                    label="Format"
                    options={FORMATS}
                    value={config.format}
                    onChange={(format) => setConfig(withFormat(config, format))}
                  />
                </Field>

                {isPdf && (
                  <Field label="Files">
                    <div className="flex items-center gap-2">
                      <Segment
                        label="Files"
                        options={SPLITS}
                        value={config.split}
                        onChange={(split) => set({ split })}
                      />
                      {config.split === "every" && (
                        <label className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={Math.max(1, pageCount)}
                            value={config.every}
                            onChange={(event) =>
                              set({ every: Math.max(1, Number(event.target.value) || 1) })
                            }
                            className={cn(inputStyle, "readout w-16")}
                          />
                          <span className="text-[13px] text-ink-soft">pages</span>
                        </label>
                      )}
                    </div>
                  </Field>
                )}

                <Field label="Quality">
                  <Segment
                    label="Quality"
                    options={QUALITIES.filter((value) => isPdf || value !== "original").map(
                      (value) => ({ value, label: qualityLabel(value) }),
                    )}
                    value={config.quality}
                    onChange={(quality) => set({ quality })}
                  />
                </Field>
              </div>

              {isPdf && (
                <div className="border-t border-line pt-5">
                  <p className="etch mb-2.5 text-ink-soft">Add</p>
                  <div className="flex flex-wrap gap-2">
                    <Chip
                      on={Boolean(config.numbers)}
                      icon={Hash}
                      label="Page numbers"
                      onClick={() =>
                        set({ numbers: config.numbers ? null : DEFAULT_NUMBERING })
                      }
                    />
                    <Chip
                      on={config.watermark !== null}
                      icon={Stamp}
                      label="Watermark"
                      onClick={() => set({ watermark: config.watermark === null ? "" : null })}
                    />
                    <Chip
                      on={config.password !== null}
                      icon={Lock}
                      label="Password"
                      onClick={() => set({ password: config.password === null ? "" : null })}
                    />
                    <Chip
                      on={config.searchable}
                      icon={ScanText}
                      label="Searchable text"
                      onClick={() => set({ searchable: !config.searchable })}
                    />
                  </div>

                  {(config.numbers ||
                    config.watermark !== null ||
                    config.password !== null ||
                    config.searchable) && (
                    <div className="mt-3 space-y-2">
                      {config.numbers && (
                        <Detail>
                          <AnchorPicker
                            value={config.numbers.anchor}
                            onChange={(anchor) =>
                              set({ numbers: { ...config.numbers!, anchor } })
                            }
                          />
                          <Segment
                            label="Style"
                            options={STYLES}
                            value={config.numbers.style}
                            onChange={(style) => set({ numbers: { ...config.numbers!, style } })}
                          />
                          <label className="flex items-center gap-2">
                            <span className="text-[13px] text-ink-soft">start at</span>
                            <input
                              type="number"
                              min={0}
                              value={config.numbers.start}
                              onChange={(event) =>
                                set({
                                  numbers: {
                                    ...config.numbers!,
                                    start: Math.max(0, Number(event.target.value) || 0),
                                  },
                                })
                              }
                              className={cn(inputStyle, "readout w-16")}
                            />
                          </label>
                        </Detail>
                      )}

                      {config.watermark !== null && (
                        <Detail>
                          <input
                            autoFocus
                            value={config.watermark}
                            onChange={(event) => set({ watermark: event.target.value })}
                            placeholder="DRAFT"
                            maxLength={40}
                            className={cn(inputStyle, "w-64")}
                          />
                          <span className="text-[13px] text-ink-soft">
                            across every page, faintly
                          </span>
                        </Detail>
                      )}

                      {config.password !== null && (
                        <Detail>
                          <input
                            autoFocus
                            type="password"
                            value={config.password}
                            onChange={(event) => set({ password: event.target.value })}
                            placeholder="Password"
                            className={cn(inputStyle, "w-64")}
                          />
                          <span className="text-[13px] text-ink-soft">
                            needed to open the file, and impossible to recover
                          </span>
                        </Detail>
                      )}

                      {config.searchable && (
                        <Detail>
                          <span className="text-[13px] text-ink-soft">
                            Reads the pages and lays the words on top, invisibly, so the file can
                            be searched. English, and slow on long documents
                          </span>
                        </Detail>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3 sm:px-6">
        <p className="min-w-0 flex-1 truncate text-[13px] text-ink-muted">
          {status && <span className="readout text-ink">{status}</span>}
        </p>

        {exporting ? (
          <Button variant="outline" size="sm" onClick={cancelExport}>
            Stop
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="export-options"
            disabled={working}
            className={cn(open && "border-ink bg-line/60")}
          >
            <SlidersHorizontal className="size-3.5" strokeWidth={1.75} />
            {open ? "Hide options" : "Options"}
            <ChevronDown
              className={cn(
                "size-3.5 transition-transform duration-200",
                open && "rotate-180",
              )}
              strokeWidth={1.75}
            />
          </Button>
        )}

        <Button size="sm" onClick={() => void startExport()} disabled={working}>
          {working ? (
            <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
          ) : (
            <Download className="size-3.5" strokeWidth={1.75} />
          )}
          Export
        </Button>
      </div>
    </div>
  );
}
