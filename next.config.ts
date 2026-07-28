import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * `connect-src 'self'` and `form-action 'none'` are the product, not hardening:
 * they make "your files never leave this tab" enforced by the browser rather
 * than merely claimed by us.
 */
const csp = [
  "default-src 'self'",
  // pdf.js decodes JBIG2/JPEG2000 (i.e. most scans) in WebAssembly, and
  // Tesseract is WebAssembly end to end. Without this, scanned PDFs fail.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self' data:",
  "connect-src 'self' blob: data:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
]
  .join("; ")
  .concat(isDev ? "" : "; upgrade-insecure-requests");

const nextConfig: NextConfig = {
  turbopack: { root: import.meta.dirname },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          {
            key: "Permissions-Policy",
            value: "geolocation=(), camera=(), microphone=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
