"use client";

import { memo, useEffect, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Crop, RotateCw, Trash2 } from "lucide-react";
import { renderThumbnail } from "@/lib/pdf/thumbnails";
import { displaySize, isQuarterTurned, mediaBoxToDisplayRect } from "@/lib/pdf/geometry";
import type { PageItem } from "@/lib/pdf/types";
import { usePageSelected, useSourceLabel, useWorkspace } from "@/lib/workspace/store";
import { cn } from "@/lib/cn";

function Card({
  page,
  position,
  editable,
}: {
  page: PageItem;
  position: number;
  editable: boolean;
}) {
  const selected = usePageSelected(page.id);
  const sourceLabel = useSourceLabel(page.docId);
  const togglePage = useWorkspace((state) => state.togglePage);
  const rotate = useWorkspace((state) => state.rotate);
  const remove = useWorkspace((state) => state.remove);

  const [thumbnail, setThumbnail] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: page.id, disabled: !editable });

  useEffect(() => {
    let live = true;
    renderThumbnail(page.docId, page.pageIndex)
      .then((url) => live && setThumbnail(url))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [page.docId, page.pageIndex]);

  // The thumbnail already carries the page's own rotation, so only the turn the
  // user applied is added on top of it.
  const turned = isQuarterTurned(page.turn);
  const angle = page.rotation + page.turn;
  const view = displaySize(page.width, page.height, angle);
  const kept = page.crop
    ? mediaBoxToDisplayRect(page.crop, page.width, page.height, angle)
    : { x: 0, y: 0, ...view };

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 30 : undefined,
      }}
      className={cn("group relative", isDragging && "opacity-40")}
    >
      <div
        {...attributes}
        {...listeners}
        onClick={(event) => togglePage(page.id, event.shiftKey)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            togglePage(page.id, event.shiftKey);
          }
        }}
        aria-pressed={selected}
        className={cn(
          "relative block w-full touch-none overflow-hidden rounded-[3px] bg-sheet",
          "shadow-[0_1px_2px_rgba(21,26,24,0.10),0_6px_16px_-8px_rgba(21,26,24,0.22)]",
          "outline-offset-[3px] transition-shadow duration-150",
          editable && "cursor-grab active:cursor-grabbing",
          selected
            ? "outline outline-2 outline-ink"
            : "outline outline-1 outline-line hover:outline-ink-faint",
        )}
        style={{ aspectRatio: `${kept.width} / ${kept.height}` }}
      >
        {thumbnail && (
          // The card is the kept area, so the whole page is laid out inside it
          // and pulled across until only that area is left showing.
          <div
            className="absolute"
            style={{
              left: `${(-kept.x / kept.width) * 100}%`,
              top: `${(-kept.y / kept.height) * 100}%`,
              width: `${(view.width / kept.width) * 100}%`,
              height: `${(view.height / kept.height) * 100}%`,
            }}
          >
            {/* Thumbnails are blob: URLs rendered on this device. Routing them
                through next/image would send page contents to an image proxy. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={thumbnail}
              alt=""
              draggable={false}
              className="absolute top-1/2 left-1/2 max-w-none"
              style={{
                width: turned ? `${(view.height / view.width) * 100}%` : "100%",
                transform: `translate(-50%, -50%) rotate(${page.turn}deg)`,
              }}
            />
          </div>
        )}

        {!thumbnail && !failed && (
          <div className="absolute inset-0 animate-pulse bg-steel-100" />
        )}

        {failed && (
          <div className="absolute inset-0 flex items-center justify-center bg-steel-100 p-3">
            <span className="etch text-center text-breach">Will not render</span>
          </div>
        )}

        <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
          {sourceLabel && (
            <span className="readout rounded-[2px] bg-steel-900/85 px-1.5 py-0.5 text-[10px] leading-none text-white">
              {sourceLabel}
            </span>
          )}
          {page.crop && (
            <span
              title="Cropped"
              className="flex size-[18px] items-center justify-center rounded-[2px] bg-steel-900/85 text-white"
            >
              <Crop className="size-3" strokeWidth={2} />
            </span>
          )}
        </div>

        {editable && (
          <div
            className={cn(
              "absolute top-1.5 right-1.5 flex gap-0.5 rounded-full bg-steel-900/88 p-0.5",
              "opacity-0 transition-opacity duration-150",
              "group-hover:opacity-100 group-focus-within:opacity-100",
            )}
          >
            <button
              type="button"
              title="Rotate 90° right"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                rotate([page.id], 90);
              }}
              className="flex size-6 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/15 hover:text-white"
            >
              <RotateCw className="size-3.5" strokeWidth={1.75} />
              <span className="sr-only">Rotate page {position} right</span>
            </button>
            <button
              type="button"
              title="Remove page"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                remove([page.id]);
              }}
              className="flex size-6 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-breach-solid hover:text-white"
            >
              <Trash2 className="size-3.5" strokeWidth={1.75} />
              <span className="sr-only">Remove page {position}</span>
            </button>
          </div>
        )}
      </div>

      <p
        className={cn(
          "readout mt-2 text-center text-[11px] transition-colors",
          selected ? "text-ink" : "text-ink-faint",
        )}
      >
        {position}
      </p>
    </li>
  );
}

export const PageCard = memo(Card);
