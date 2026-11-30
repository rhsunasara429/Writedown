import Link from "next/link";
import Brand from "@/components/Brand";
import { MailIcon } from "@/components/Icons";

/* ── Types ──────────────────────────────────────────────────────────────── */
type FooterLink =
  | { label: string; href: string; external?: boolean }
  | { label: string; note: string };

type FooterColumn = { heading: string; links: FooterLink[] };

/* ── Column data ─────────────────────────────────────────────────────────── */
const COLUMNS: FooterColumn[] = [
  {
    heading: "Product",
    links: [
      { label: "Features", href: "#features" },
      { label: "Templates", href: "#templates" },
      { label: "Pricing", href: "#pricing" },
      { label: "FAQ", href: "#faq" },
    ],
  },
  {
    heading: "Studio",
    links: [
      { label: "Open studio", href: "/studio" },
      { label: "Sign in", href: "/login" },
    ],
  },
  {
    heading: "Resources",
    links: [
      { label: "How it works", href: "#how-it-works" },
      { label: "File support", href: "#features" },
      { label: "Data export", href: "#features" },
    ],
  },
];

/* ── Helpers ─────────────────────────────────────────────────────────────── */
function isLink(l: FooterLink): l is { label: string; href: string; external?: boolean } {
  return "href" in l;
}

function FooterLinkItem({ link }: { link: FooterLink }) {
  if (!isLink(link)) {
    return (
      <li>
        <span className="text-sm text-night-muted/60">
          {link.label}{" "}
          <span className="text-xs">(coming soon)</span>
        </span>
      </li>
    );
  }

  const isAnchor = link.href.startsWith("#");
  const baseClass =
    "text-sm text-night-muted outline-none transition-colors hover:text-soft-white focus-visible:rounded focus-visible:ring-2 focus-visible:ring-accent-lime";

  if (isAnchor) {
    return (
      <li>
        <a href={link.href} className={baseClass}>
          {link.label}
        </a>
      </li>
    );
  }

  return (
    <li>
      <Link
        href={link.href}
        className={baseClass}
        {...(link.external
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {})}
      >
        {link.label}
      </Link>
    </li>
  );
}

/* ── Component ────────────────────────────────────────────────────────────── */
export default function SiteFooter() {
  /* env-configurable contact — hidden when unset */
  const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

  return (
    <footer
      className="border-t border-night-line/50 bg-night-soft"
      aria-label="Site footer"
    >
      {/* Top grid */}
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-2 md:grid-cols-4 lg:gap-16">
          {/* Brand column */}
          <div className="col-span-2 md:col-span-1">
            <Link
              href="/"
              className="inline-block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent-lime"
              aria-label="Writedown — go to homepage"
            >
              <Brand
                markClassName="h-8 w-8"
                wordmarkClassName="text-soft-white"
              />
            </Link>
            <p className="mt-4 max-w-[22ch] text-sm leading-relaxed text-night-muted">
              Notes in. Ready-to-submit work out.{" "}
              <span className="text-accent-lime">Built for students.</span>
            </p>

            {/* Contact — only rendered if env var is set */}
            {contactEmail && (
              <a
                href={`mailto:${contactEmail}`}
                className="mt-5 inline-flex items-center gap-2 text-sm text-night-muted outline-none transition-colors hover:text-soft-white focus-visible:rounded focus-visible:ring-2 focus-visible:ring-accent-lime"
              >
                <MailIcon className="h-4 w-4 shrink-0" />
                {contactEmail}
              </a>
            )}
          </div>

          {/* Nav columns */}
          {COLUMNS.map(({ heading, links }) => (
            <div key={heading}>
              <h3 className="mb-4 text-xs font-semibold uppercase tracking-widest text-night-muted/70">
                {heading}
              </h3>
              <ul className="space-y-3" role="list">
                {links.map((link) => (
                  <FooterLinkItem key={link.label} link={link} />
                ))}
              </ul>
            </div>
          ))}

          {/* Legal / Contact column */}
          <div>
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-widest text-night-muted/70">
              Legal
            </h3>
            <ul className="space-y-3" role="list">
              {/* Privacy & Terms — pages don't exist yet, shown as coming soon */}
              <li>
                <span className="text-sm text-night-muted/60">
                  Privacy policy{" "}
                  <span className="text-xs">(coming soon)</span>
                </span>
              </li>
              <li>
                <span className="text-sm text-night-muted/60">
                  Terms of service{" "}
                  <span className="text-xs">(coming soon)</span>
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom row */}
      <div className="border-t border-night-line/40">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-night-muted/60 sm:flex-row sm:px-6 lg:px-8">
          <p>
            &copy; {new Date().getFullYear()} Writedown. All rights reserved.
          </p>
          <p className="flex items-center gap-1.5">
            <span
              role="img"
              aria-label="graduation cap"
              className="text-base"
            >
              🎓
            </span>
            Built for students, by people who survived finals.
          </p>
        </div>
      </div>
    </footer>
  );
}
