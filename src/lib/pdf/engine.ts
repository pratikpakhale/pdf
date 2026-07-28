import * as Comlink from "comlink";
import type { PdfWorkerApi } from "./worker";

let remote: Comlink.Remote<PdfWorkerApi> | null = null;

/** The pdf-lib side of the app. Structural edits never touch the main thread. */
export function engine(): Comlink.Remote<PdfWorkerApi> {
  if (!remote) {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
      name: "pdf-engine",
    });
    remote = Comlink.wrap<PdfWorkerApi>(worker);
  }
  return remote;
}
