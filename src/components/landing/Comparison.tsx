"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import SectionHeading from "@/components/landing/SectionHeading";
import { CheckIcon, XIcon } from "@/components/Icons";

interface ComparisonRow {
  id: string;
  aspect: string;
  generic: string;
  writedown: string;
}

const ROWS: ComparisonRow[] = [
  {
    id: "workspace",
    aspect: "Workspace",
    generic: "A blank chat every time you open it",
    writedown: "A persistent study workspace that keeps your setup",
  },
  {
    id: "output",
    aspect: "Output",
    generic: "Text replies you copy and paste elsewhere",
    writedown: "Downloadable PPTX decks and DOCX reports",
  },
  {
    id: "setup",
    aspect: "Setup",
    generic: "Re-typed, copy-pasted prompts",
    writedown: "Reusable agents you build once from plain English",
  },
  {
    id: "files",
    aspect: "Your material",
    generic: "No file context unless you paste it in",
    writedown: "Upload PDF, Word, text, and Markdown",
  },
  {
    id: "research",
    aspect: "Research",
    generic: "Answers without references",
    writedown: "Research with sources you can cite",
  },
  {
    id: "organization",
    aspect: "Everything in one place",
    generic: "Separate tabs and tools for each step",
    writedown: "Agents, history, and files in one workspace",
  },
];

const containerVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } },
};

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0 },
};

function MobileComparisonCard({ row }: { row: ComparisonRow }) {
  const reducedMotion = useReducedMotion();
  const titleId = `comparison-${row.id}-title`;

  return (
    <motion.article
      variants={cardVariants}
      initial={reducedMotion ? "visible" : "hidden"}
      whileInView={reducedMotion ? undefined : "visible"}
      viewport={{ once: true, amount: 0.3 }}
      aria-labelledby={titleId}
      className="rounded-2xl border border-night-line/50 bg-night-soft/60 p-5"
    >
      <h3 id={titleId} className="text-xs font-semibold uppercase tracking-[0.16em] text-night-muted">
        {row.aspect}
      </h3>

      <dl className="mt-4 space-y-3">
        <div className="flex items-start gap-3">
          <XIcon className="mt-0.5 h-4 w-4 shrink-0 text-night-muted/60" />
          <div className="min-w-0">
            <dt className="text-xs font-medium text-night-muted">Generic AI chat</dt>
            <dd className="mt-0.5 text-sm leading-relaxed text-night-muted">{row.generic}</dd>
          </div>
        </div>
        <div className="flex items-start gap-3 border-t border-night-line/40 pt-3">
          <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent-lime" />
          <div className="min-w-0">
            <dt className="text-xs font-medium text-soft-white">Writedown</dt>
            <dd className="mt-0.5 text-sm leading-relaxed text-soft-white">{row.writedown}</dd>
          </div>
        </div>
      </dl>
    </motion.article>
  );
}

export default function Comparison() {
  const reducedMotion = useReducedMotion();

  return (
    <section
      id="comparison"
      aria-labelledby="comparison-heading"
      className="relative isolate overflow-hidden border-t border-night-line/40 px-4 py-24 sm:px-6 sm:py-32 lg:px-8"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="landing-grid absolute inset-0 opacity-[0.12]" />
        <div className="absolute inset-0 bg-radial-[ellipse_at_50%_-10%] from-accent-indigo/10 via-transparent to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl">
        <SectionHeading
          id="comparison-heading"
          eyebrow="Why different"
          title="A studio, not a chat box"
          description="Generic AI chat gives you a blank box and text back. Writedown keeps your material, your agents, and your finished files together."
        />

        <motion.div
          variants={containerVariants}
          initial={reducedMotion ? "visible" : "hidden"}
          whileInView={reducedMotion ? undefined : "visible"}
          viewport={{ once: true, amount: 0.15 }}
          className="mt-16 lg:mt-20"
        >
          <div className="hidden overflow-hidden rounded-2xl border border-night-line/50 bg-night-soft/40 lg:block">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">
                Comparison of a generic AI chat assistant and Writedown across workspace,
                output, setup, uploaded material, research, and organization.
              </caption>
              <thead>
                <tr className="border-b border-night-line/60">
                  <th
                    scope="col"
                    className="w-[22%] px-6 py-5 text-xs font-semibold uppercase tracking-[0.14em] text-night-muted"
                  >
                    What you need
                  </th>
                  <th
                    scope="col"
                    className="w-[39%] px-6 py-5 text-xs font-semibold uppercase tracking-[0.14em] text-night-muted"
                  >
                    Generic AI chat
                  </th>
                  <th
                    scope="col"
                    className="w-[39%] bg-accent-lime/[0.06] px-6 py-5 text-xs font-semibold uppercase tracking-[0.14em] text-accent-lime"
                  >
                    Writedown
                  </th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.id} className="border-b border-night-line/40 last:border-b-0">
                    <th
                      scope="row"
                      className="px-6 py-5 align-top text-sm font-semibold text-soft-white"
                    >
                      {row.aspect}
                    </th>
                    <td className="px-6 py-5 align-top">
                      <div className="flex items-start gap-3">
                        <XIcon
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0 text-night-muted/60"
                        />
                        <span className="text-sm leading-relaxed text-night-muted">{row.generic}</span>
                      </div>
                    </td>
                    <td className="bg-accent-lime/[0.06] px-6 py-5 align-top">
                      <div className="flex items-start gap-3">
                        <CheckIcon
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0 text-accent-lime"
                        />
                        <span className="text-sm leading-relaxed text-soft-white">{row.writedown}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:hidden">
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {ROWS.map((row) => (
                <li key={row.id} className="h-full">
                  <MobileComparisonCard row={row} />
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
