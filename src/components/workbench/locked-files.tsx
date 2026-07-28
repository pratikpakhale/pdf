"use client";

import { LockedFile } from "@/components/workbench/locked-file";
import { useEditable, useWorkspace } from "@/lib/workspace/store";

export function LockedFiles() {
  const locked = useWorkspace((state) => state.locked);
  const unlock = useWorkspace((state) => state.unlock);
  const dismissLocked = useWorkspace((state) => state.dismissLocked);
  const editable = useEditable();

  if (locked.length === 0) return null;

  return (
    <ul className="mb-8 space-y-2">
      {locked.map((entry) => (
        <li key={entry.key}>
          <LockedFile
            name={entry.name}
            disabled={!editable}
            onUnlock={(password) => unlock(entry.key, password)}
            onDismiss={() => dismissLocked(entry.key)}
          />
        </li>
      ))}
    </ul>
  );
}
