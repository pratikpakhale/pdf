/// <reference lib="webworker" />
import * as Comlink from "comlink";
import * as operations from "./operations";

/** Spread rather than exposed directly: Comlink wants a plain object, not a
 * module namespace. Everything operations exports is part of the worker's API,
 * so there is no second list to keep in step. */
const api = { ...operations };

export type PdfWorkerApi = typeof api;

Comlink.expose(api);
