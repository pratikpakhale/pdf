/**
 * Counts the bytes this tab actually puts on the wire.
 *
 * The privacy claim is only worth making if it is measurable, so every API
 * capable of carrying a payload off the device is wrapped at startup and its
 * request bodies are weighed. A reading of zero is evidence, not a promise.
 */

export type Reading = {
  bytesOut: number;
  externalHosts: string[];
};

const EMPTY: Reading = {
  bytesOut: 0,
  externalHosts: [],
};

let bytesOut = 0;
const externalHosts = new Set<string>();

let snapshot: Reading = EMPTY;
let installed = false;
const listeners = new Set<() => void>();

function publish() {
  snapshot = { bytesOut, externalHosts: [...externalHosts] };
  for (const listener of listeners) listener();
}

function weigh(body: unknown): number {
  if (body === null || body === undefined || body === "") return 0;
  if (typeof body === "string") return new TextEncoder().encode(body).length;
  if (body instanceof Blob) return body.size;
  if (body instanceof ArrayBuffer) return body.byteLength;
  if (ArrayBuffer.isView(body)) return body.byteLength;
  if (body instanceof URLSearchParams) {
    return new TextEncoder().encode(body.toString()).length;
  }
  if (typeof FormData !== "undefined" && body instanceof FormData) {
    let total = 0;
    for (const [key, value] of body.entries()) {
      total += new TextEncoder().encode(key).length;
      total += value instanceof Blob ? value.size : String(value).length;
    }
    return total;
  }
  // A streamed body has no knowable length up front. `connect-src 'self'` means
  // one cannot reach another origin anyway, and a cross-origin attempt would
  // still show up under externalHosts.
  return 0;
}

function record(target: string | URL | Request, body: unknown) {
  bytesOut += weigh(body);

  try {
    const href =
      typeof target === "string"
        ? target
        : target instanceof URL
          ? target.href
          : target.url;
    const url = new URL(href, location.href);
    if (url.origin !== location.origin && url.protocol.startsWith("http")) {
      externalHosts.add(url.host);
    }
  } catch {
    // Opaque or relative-unresolvable target; the byte count still stands.
  }

  publish();
}

export function installNetMonitor() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  const nativeFetch = window.fetch.bind(window);
  window.fetch = function patchedFetch(input, init) {
    const body = init?.body ?? (input instanceof Request ? input.body : null);
    record(input as string | URL | Request, body);
    return nativeFetch(input as RequestInfo, init);
  };

  const nativeOpen = XMLHttpRequest.prototype.open;
  const nativeSend = XMLHttpRequest.prototype.send;
  const urls = new WeakMap<XMLHttpRequest, string>();

  XMLHttpRequest.prototype.open = function patchedOpen(
    this: XMLHttpRequest,
    method: string,
    url: string | URL,
    ...rest: unknown[]
  ) {
    urls.set(this, String(url));
    return (nativeOpen as (...args: unknown[]) => void).call(
      this,
      method,
      url,
      ...rest,
    );
  } as typeof XMLHttpRequest.prototype.open;

  XMLHttpRequest.prototype.send = function patchedSend(
    this: XMLHttpRequest,
    body?: Document | XMLHttpRequestBodyInit | null,
  ) {
    record(urls.get(this) ?? location.href, body);
    return nativeSend.call(this, body as XMLHttpRequestBodyInit | null);
  };

  if (typeof navigator.sendBeacon === "function") {
    const nativeBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = function patchedBeacon(url, data) {
      record(url, data);
      return nativeBeacon(url, data);
    };
  }

  if (typeof WebSocket !== "undefined") {
    const nativeWsSend = WebSocket.prototype.send;
    WebSocket.prototype.send = function patchedWsSend(
      this: WebSocket,
      data: Parameters<WebSocket["send"]>[0],
    ) {
      record(this.url, data);
      return nativeWsSend.call(this, data);
    };
  }

  publish();
}

export function subscribeToNet(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function readNet(): Reading {
  return snapshot;
}

export function readNetOnServer(): Reading {
  return EMPTY;
}
