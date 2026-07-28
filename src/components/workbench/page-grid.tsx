"use client";

import { useMemo } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { PageCard } from "@/components/workbench/page-card";
import { useEditable, useWorkspace } from "@/lib/workspace/store";

export function PageGrid() {
  const pages = useWorkspace((state) => state.pages);
  const reorder = useWorkspace((state) => state.reorder);
  const editable = useEditable();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const ids = useMemo(() => pages.map((page) => page.id), [pages]);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) reorder(String(active.id), String(over.id));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        <ul className="grid grid-cols-2 items-start gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
          {pages.map((page, index) => (
            <PageCard
              key={page.id}
              page={page}
              position={index + 1}
              editable={editable}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
