import Link from "next/link";
import Brand from "@/components/Brand";
import { GraduationCapIcon, MailIcon } from "@/components/Icons";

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
      { label: "Skills", href: "#skills" },
      { label: "How it works", href: "#how-it-works" },
      { label: "Workspace", href: "#workspace" },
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
];

/* ── Helpers ─────────────────────────────────────────────────────────────── */
function isLink(l: FooterLink): l is { label: string; href: string; external?: boolean } {
  return "href" in l;
}

function FooterLinkItem({ link }: { link: FooterLink }) {
  if (!isLink(link)) {
    return (
      <li>
        <span className="text-sm text-[#6e6e73]">
          {link.label}{" "}
          <span className="text-xs">(coming soon)</span>
        </span>
      </li>
    );
  }

  const isAnchor = link.href.startsWith("#");
  const baseClass =
    "inline-flex min-h-10 min-w-10 items-center px-2 -mx-2 text-sm text-[#6e6e73] outline-none transition-colors hover:text-[#1d1d1f] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#0066cc]";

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
      className="bg-[#f5f5f7]"
      aria-label="Site footer"
    >
      {/* Top grid */}
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-2 md:grid-cols-4 lg:gap-16">
          {/* Brand column */}
          <div className="col-span-2 md:col-span-1">
            <Link
              href="/"
              className="inline-flex min-h-10 items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#0066cc]"
              aria-label="Writedown — go to homepage"
            >
              <Brand
                markClassName="h-8 w-8"
                wordmarkClassName="text-[#1d1d1f]"
              />
            </Link>
            <p className="mt-4 max-w-[24ch] text-sm leading-relaxed text-[#6e6e73]">
              Build your own AI agents for academic work. Completely free during beta.
            </p>

            {/* Contact — only rendered if env var is set */}
            {contactEmail && (
              <a
                href={`mailto:${contactEmail}`}
                className="mt-5 inline-flex min-h-10 items-center gap-2 text-sm text-[#6e6e73] outline-none transition-colors hover:text-[#1d1d1f] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#0066cc]"
              >
                <MailIcon className="h-4 w-4 shrink-0" />
                {contactEmail}
              </a>
            )}
          </div>

          {/* Nav columns */}
          {COLUMNS.map(({ heading, links }) => (
            <div key={heading}>
              <h3 className="mb-4 text-xs font-semibold uppercase tracking-widest text-[#333333]">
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
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-widest text-[#333333]">
              Legal
            </h3>
            <ul className="space-y-3" role="list">
              {/* Privacy & Terms — pages don't exist yet, shown as coming soon */}
              <li>
                <span className="text-sm text-[#6e6e73]">
                  Privacy policy{" "}
                  <span className="text-xs">(coming soon)</span>
                </span>
              </li>
              <li>
                <span className="text-sm text-[#6e6e73]">
                  Terms of service{" "}
                  <span className="text-xs">(coming soon)</span>
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom row */}
      <div className="border-t border-[#e0e0e0]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-[#6e6e73] sm:flex-row sm:px-6 lg:px-8">
          <p>
            &copy; {new Date().getFullYear()} Writedown. All rights reserved.
          </p>
          <p className="flex items-center gap-1.5">
            <GraduationCapIcon className="h-4 w-4 text-[#0066cc]" />
            Built for students, by people who survived finals.
          </p>
        </div>
      </div>
    </footer>
  );
}
