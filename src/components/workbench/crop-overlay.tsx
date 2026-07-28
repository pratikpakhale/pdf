"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { renderThumbnail } from "@/lib/pdf/thumbnails";
import {
  displaySize,
  isQuarterTurned,
  mediaBoxToDisplayRect,
  type Box,
} from "@/lib/pdf/geometry";
import type { PageItem } from "@/lib/pdf/types";

const MIN = 0.02;
const MAX_WIDTH = 900;

function clamp(value: number) {
  return Math.min(1, Math.max(0, value));
}

/** A page that is already cropped opens showing the area it is keeping. */
function startingRect(page: PageItem): Box | null {
  if (!page.crop) return null;
  const angle = page.rotation + page.turn;
  const view = displaySize(page.width, page.height, angle);
  const kept = mediaBoxToDisplayRect(page.crop, page.width, page.height, angle);
  return {
    x: kept.x / view.width,
    y: kept.y / view.height,
    width: kept.width / view.width,
    height: kept.height / view.height,
  };
}

/**
 * The rectangle is kept as a fraction of what is on screen, so one drag can be
 * applied to a selection of pages that are not all the same size.
 */
export function CropOverlay({
  page,
  count,
  cropped,
  onApply,
  onClear,
  onClose,
}: {
  page: PageItem;
  count: number;
  cropped: boolean;
  onApply: (fraction: Box) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const [image, setImage] = useState<string | null>(null);
  const [rect, setRect] = useState<Box | null>(() => startingRect(page));
  const [fitted, setFitted] = useState<{ width: number; height: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const origin = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let live = true;
    renderThumbnail(page.docId, page.pageIndex, 900)
      .then((url) => live && setImage(url))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [page.docId, page.pageIndex]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const angle = page.rotation + page.turn;
  const view = displaySize(page.width, page.height, angle);
  const turned = isQuarterTurned(page.turn);

  // The surface holds nothing in flow, so an aspect ratio alone would leave it
  // with no size at all. It is fitted to the space around it instead.
  useEffect(() => {
    const node = frame.current;
    if (!node) return;

    const fit = () => {
      const scale = Math.min(
        node.clientWidth / view.width,
        node.clientHeight / view.height,
        MAX_WIDTH / view.width,
      );
      if (scale > 0) setFitted({ width: view.width * scale, height: view.height * scale });
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(node);
    return () => observer.disconnect();
  }, [view.width, view.height]);

  const pointAt = (event: React.PointerEvent) => {
    const bounds = surface.current!.getBoundingClientRect();
    return {
      x: clamp((event.clientX - bounds.left) / bounds.width),
      y: clamp((event.clientY - bounds.top) / bounds.height),
    };
  };

  const start = (event: React.PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    origin.current = pointAt(event);
    setRect(null);
  };

  const move = (event: React.PointerEvent) => {
    if (!origin.current) return;
    const now = pointAt(event);
    const from = origin.current;
    setRect({
      x: Math.min(from.x, now.x),
      y: Math.min(from.y, now.y),
      width: Math.abs(now.x - from.x),
      height: Math.abs(now.y - from.y),
    });
  };

  const end = () => {
    origin.current = null;
    setRect((current) =>
      current && current.width > MIN && current.height > MIN ? current : null,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-steel-950/70 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex min-h-0 flex-1 p-6">
          <div ref={frame} className="relative min-h-0 flex-1">
            {fitted && (
              <div
                ref={surface}
                onPointerDown={start}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={end}
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 cursor-crosshair touch-none overflow-hidden bg-sheet select-none"
                style={{ width: fitted.width, height: fitted.height }}
              >
                {image && (
                  // A blob: URL rendered on this device; next/image would proxy it.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={image}
                    alt=""
                    draggable={false}
                    className="absolute top-1/2 left-1/2 max-w-none"
                    style={{
                      width: turned ? `${(view.height / view.width) * 100}%` : "100%",
                      transform: `translate(-50%, -50%) rotate(${page.turn}deg)`,
                    }}
                  />
                )}

                {rect && (
                  <>
                    <div
                      className="pointer-events-none absolute inset-0 bg-steel-950/55"
                      style={{
                        clipPath: `polygon(0% 0%, 0% 100%, ${rect.x * 100}% 100%, ${rect.x * 100}% ${rect.y * 100}%, ${(rect.x + rect.width) * 100}% ${rect.y * 100}%, ${(rect.x + rect.width) * 100}% ${(rect.y + rect.height) * 100}%, ${rect.x * 100}% ${(rect.y + rect.height) * 100}%, ${rect.x * 100}% 100%, 100% 100%, 100% 0%)`,
                      }}
                    />
                    <div
                      className="pointer-events-none absolute border border-seal-lamp"
                      style={{
                        left: `${rect.x * 100}%`,
                        top: `${rect.y * 100}%`,
                        width: `${rect.width * 100}%`,
                        height: `${rect.height * 100}%`,
                      }}
                    />
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-white/10 bg-steel-950">
          <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3 sm:px-6">
            <p className="min-w-0 flex-1 truncate text-[13px] text-white/55">
              {rect ? (
                <span className="readout text-white">
                  {Math.round(rect.width * view.width)} × {Math.round(rect.height * view.height)}
                </span>
              ) : (
                "Drag across the page to keep only that area"
              )}
            </p>

            {cropped && (
              <Button
                variant="quiet"
                size="sm"
                onClick={onClear}
                className="text-white/60 hover:bg-white/10 hover:text-white"
              >
                Clear crop
              </Button>
            )}
            <Button
              variant="quiet"
              size="sm"
              onClick={onClose}
              className="text-white/60 hover:bg-white/10 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!rect}
              onClick={() => rect && onApply(rect)}
              className="bg-sheet text-steel-900 hover:bg-white"
            >
              Crop {count} {count === 1 ? "page" : "pages"}
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
