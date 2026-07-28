/**
 * Everything about files entering the workspace: what the app accepts, how a
 * file's kind is decided, and the landing-page handoff.
 */

export const ACCEPT = "application/pdf,.pdf,image/jpeg,image/png,.jpg,.jpeg,.png";

export function usableFiles(list: FileList | File[] | null): File[] {
  if (!list) return [];
  return [...list].filter(
    (file) =>
      /^(application\/pdf|image\/(jpeg|png))$/.test(file.type) ||
      /\.(pdf|jpe?g|png)$/i.test(file.name),
  );
}

export function imageKind(file: File): "jpeg" | "png" | null {
  if (file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name)) return "jpeg";
  if (file.type === "image/png" || /\.png$/i.test(file.name)) return "png";
  return null;
}

/**
 * Files chosen on the landing page are handed to the workbench through module
 * state rather than the URL. They are never serialized, never persisted, and
 * the reference is dropped the moment the workbench picks them up.
 */
let pending: File[] = [];

export function handOff(files: FileList | File[]) {
  pending = [...files];
}

export function collect(): File[] {
  const files = pending;
  pending = [];
  return files;
}
