import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_TAGLINE } from "./site";

export const SOCIAL_IMAGE_SIZE = { width: 1200, height: 630 };
export const SOCIAL_IMAGE_TYPE = "image/png";
export const SOCIAL_IMAGE_ALT = `${SITE_NAME} — ${SITE_TAGLINE}. Merge, split, compress, crop, number, watermark and lock PDFs entirely in your browser.`;

const BENCH = "#0b0f0e";
const INK = "#f3f5f3";
const MUTED = "#6d7a74";
const LAMP = "#35e08f";
const RULE = "rgba(243,245,243,0.12)";

const READOUTS = [
  { label: "Uploaded", value: "0 B", lit: true },
  { label: "Size limit", value: "Your RAM" },
  { label: "Account", value: "None" },
];

function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="7" fill="#141a18" />
      <path
        d="M7.6 4H16l5 5v15.4a1.6 1.6 0 0 1-1.6 1.6H7.6A1.6 1.6 0 0 1 6 24.4V5.6A1.6 1.6 0 0 1 7.6 4Z"
        fill={INK}
      />
      <path d="M16 4l5 5h-5V4Z" fill="#b7c0bb" />
      <circle cx="23.5" cy="23.5" r="5.6" fill="#141a18" />
      <circle cx="23.5" cy="23.5" r="4" fill={LAMP} />
    </svg>
  );
}

export function renderSocialImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: BENCH,
          color: INK,
          padding: "72px 80px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Mark size={64} />
          <div style={{ display: "flex", fontSize: 44, letterSpacing: "-0.03em" }}>
            {SITE_NAME}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div
            style={{
              display: "flex",
              fontSize: 88,
              lineHeight: 1.05,
              letterSpacing: "-0.04em",
              maxWidth: 900,
            }}
          >
            {SITE_TAGLINE}
          </div>
          <div style={{ display: "flex", fontSize: 30, color: MUTED, maxWidth: 820 }}>
            Merge, split, compress, crop, number, watermark and lock — every page
            stays on your machine.
          </div>
        </div>

        <div style={{ display: "flex", borderTop: `1px solid ${RULE}`, paddingTop: 32, gap: 96 }}>
          {READOUTS.map((readout) => (
            <div
              key={readout.label}
              style={{ display: "flex", flexDirection: "column", gap: 10 }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: 20,
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                  color: MUTED,
                }}
              >
                {readout.label}
              </div>
              <div
                style={{ display: "flex", fontSize: 36, color: readout.lit ? LAMP : INK }}
              >
                {readout.value}
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
    SOCIAL_IMAGE_SIZE,
  );
}
