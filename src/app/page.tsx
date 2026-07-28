import Link from "next/link";
import { IntakePanel } from "@/components/intake-panel";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

/**
 * Schematics rather than icons: each glyph draws what the operation does to a
 * page, the way a control panel legend would. Every one opens the same
 * workbench with a different starting position, because there is only ever one
 * room to walk into.
 */
const SHAPE = [
  {
    intent: "merge",
    name: "Merge",
    glyph: (
      <>
        <rect x="2" y="4" width="11" height="14" rx="1" />
        <rect x="7" y="8" width="11" height="14" rx="1" />
        <path d="M22 13h6m0 0-2.5-2.5M28 13l-2.5 2.5" />
        <rect x="32" y="6" width="12" height="16" rx="1" />
      </>
    ),
  },
  {
    intent: "split",
    name: "Split",
    glyph: (
      <>
        <rect x="2" y="6" width="12" height="16" rx="1" />
        <path d="M18 14h6m0 0-2.5-2.5M24 14l-2.5 2.5" />
        <rect x="28" y="2" width="11" height="11" rx="1" />
        <rect x="28" y="16" width="11" height="11" rx="1" />
      </>
    ),
  },
  {
    intent: "organize",
    name: "Reorder",
    glyph: (
      <>
        <rect x="2" y="6" width="10" height="14" rx="1" />
        <rect x="15" y="6" width="10" height="14" rx="1" />
        <rect x="30" y="9" width="14" height="10" rx="1" />
        <path d="M31 24.5a5 5 0 0 0 8-1" />
      </>
    ),
  },
  {
    intent: "rotate",
    name: "Rotate",
    glyph: (
      <>
        <rect x="4" y="4" width="15" height="20" rx="1" />
        <path d="M28 19.5a8 8 0 1 0-3.5-13" />
        <path d="M23.5 2.5v5h5" />
      </>
    ),
  },
  {
    intent: "crop",
    name: "Crop",
    glyph: (
      <>
        <rect x="4" y="4" width="20" height="20" rx="1" />
        <path d="M14 2v22M14 14h14M28 12v16M20 24h16" strokeDasharray="0" />
      </>
    ),
  },
  {
    intent: "images-in",
    name: "From images",
    glyph: (
      <>
        <rect x="2" y="6" width="12" height="16" rx="1" />
        <circle cx="6" cy="11" r="1.5" />
        <path d="m2 19 4-4 8 7" />
        <path d="M18 14h6m0 0-2.5-2.5M24 14l-2.5 2.5" />
        <rect x="28" y="4" width="16" height="20" rx="1" />
      </>
    ),
  },
];

const FINISH = [
  {
    intent: "compress",
    name: "Compress",
    glyph: (
      <>
        <rect x="2" y="4" width="16" height="20" rx="1" />
        <path d="M6 9h8M6 13h8M6 17h5" />
        <path d="M22 14h6m0 0-2.5-2.5M28 14l-2.5 2.5" />
        <rect x="32" y="9" width="10" height="10" rx="1" />
      </>
    ),
  },
  {
    intent: "numbers",
    name: "Page numbers",
    glyph: (
      <>
        <rect x="2" y="2" width="16" height="24" rx="1" />
        <path d="M6 7h8M6 11h8M6 15h5" />
        <path d="M9 22h2" />
        <rect x="26" y="2" width="16" height="24" rx="1" />
        <path d="M30 7h8M30 11h8M30 15h5" />
        <path d="M33 22h2" />
      </>
    ),
  },
  {
    intent: "watermark",
    name: "Watermark",
    glyph: (
      <>
        <rect x="14" y="2" width="18" height="24" rx="1" />
        <path d="M18 8h10M18 12h10M18 16h7" />
        <path d="M12 24 34 4" strokeWidth="2" />
      </>
    ),
  },
  {
    intent: "protect",
    name: "Password",
    glyph: (
      <>
        <rect x="4" y="2" width="18" height="24" rx="1" />
        <path d="M8 8h10M8 12h10M8 16h7" />
        <rect x="26" y="13" width="14" height="11" rx="1.5" />
        <path d="M29 13V9a4 4 0 0 1 8 0v4" />
      </>
    ),
  },
  {
    intent: "images",
    name: "To images",
    glyph: (
      <>
        <rect x="2" y="4" width="16" height="20" rx="1" />
        <path d="M22 14h6m0 0-2.5-2.5M28 14l-2.5 2.5" />
        <rect x="32" y="6" width="12" height="16" rx="1" />
        <circle cx="36" cy="11" r="1.5" />
        <path d="m32 19 4-4 8 7" />
      </>
    ),
  },
  {
    intent: "searchable",
    name: "Searchable text",
    glyph: (
      <>
        <rect x="2" y="3" width="18" height="22" rx="1" />
        <path d="M6 9h10M6 13h10M6 17h6" />
        <circle cx="32" cy="12" r="7" />
        <path d="m37 17 6 6" />
      </>
    ),
  },
];

function Glyph({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 46 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="h-7 w-[46px] text-ink-faint transition-colors group-hover:text-ink"
    >
      {children}
    </svg>
  );
}

function Doors({
  title,
  operations,
}: {
  title: string;
  operations: Array<{ intent: string; name: string; glyph: React.ReactNode }>;
}) {
  return (
    <div>
      <h2 className="etch text-ink-soft">{title}</h2>
      <ul className="mt-5 grid gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {operations.map((operation) => (
          <li key={operation.intent}>
            <Link
              href={`/workbench?intent=${operation.intent}`}
              className="group flex h-full flex-col justify-between gap-8 bg-panel p-5 transition-colors hover:bg-panel-hover"
            >
              <Glyph>{operation.glyph}</Glyph>
              <h3 className="text-[15px] font-semibold text-ink">{operation.name}</h3>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Drawn from the same arrays the doors are, so the two cannot describe
// different products.
const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Any",
  browserRequirements: "Requires a browser with WebAssembly",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [...SHAPE, ...FINISH].map((operation) => operation.name),
};

export default function Home() {
  return (
    <main className="flex-1">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />

      <section className="mx-auto grid max-w-[1440px] items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:py-24">
        <div className="lg:col-span-5">
          <h1 className="headline text-[clamp(2.75rem,7vw,4.75rem)] text-ink">
            No server
            <br />
            ever sees
            <br />
            your files
          </h1>

          <p className="mt-7 max-w-md text-[17px] leading-relaxed text-ink-muted">
            Nothing is uploaded, because there is nowhere to upload it to.
          </p>
        </div>

        <div className="lg:col-span-7">
          <IntakePanel />
          <p className="etch mt-4 text-center text-ink-faint">
            PDF, JPG, PNG · nothing is sent
          </p>
        </div>
      </section>

      <section className="border-y border-line bg-sunken/50">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-10 px-4 py-14 sm:px-6">
          <Doors title="Shape the pages" operations={SHAPE} />
          <Doors title="Finish the file" operations={FINISH} />
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="etch text-ink-faint">PDF.</p>
          <p className="etch text-ink-faint">No cookies · no analytics</p>
        </div>
      </footer>
    </main>
  );
}
