"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  FilePdfIcon,
  FileDocxIcon,
  FileTxtIcon,
  FileMdIcon,
  FilePptxIcon,
} from "@/components/Icons";

type ChipType = "pdf" | "docx" | "txt" | "md" | "pptx";

const chipIcons: Record<ChipType, React.ComponentType<{ className?: string }>> = {
  pdf: FilePdfIcon,
  docx: FileDocxIcon,
  txt: FileTxtIcon,
  md: FileMdIcon,
  pptx: FilePptxIcon,
};

function Chip({ type }: { type: ChipType }) {
  const Icon = chipIcons[type];
  const label = type.toUpperCase();
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-accent-lime/30 bg-accent-lime/10 px-2.5 py-1.5 text-xs font-medium text-accent-lime transition-colors hover:bg-accent-lime/20"
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

function ChipGroup({ title, chips }: { title: string; chips: ChipType[] }) {
  return (
    <div className="flex items-center gap-3 whitespace-nowrap">
      <span className="text-xs font-semibold uppercase tracking-[0.1em] text-night-muted shrink-0">
        {title}
      </span>
      <div className="flex items-center gap-2">
        {chips.map((type) => (
          <Chip key={type} type={type} />
        ))}
      </div>
    </div>
  );
}

export default function FileStrip() {
  const reducedMotion = useReducedMotion();

  const bringChips: ChipType[] = ["pdf", "docx", "txt", "md"];
  const leaveChips: ChipType[] = ["pptx", "docx"];

  const trackContent = (
    <>
      <ChipGroup title="Bring the files you already use" chips={bringChips} />
      <ChipGroup title="Leave with work you can submit" chips={leaveChips} />
    </>
  );

  return (
    <section className="py-14 bg-night-soft border-t border-night-line/50 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {reducedMotion ? (
          /* Static wrapped list for reduced-motion users, at every size. */
          <div className="flex flex-col gap-8 sm:max-w-2xl">
            {trackContent}
          </div>
        ) : (
          <>
            {/* Slow marquee on desktop. */}
            <div className="relative hidden overflow-hidden sm:flex">
              <motion.div
                initial={{ x: "0%" }}
                animate={{ x: "-50%" }}
                transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
                className="flex items-center gap-10 whitespace-nowrap"
              >
                {trackContent}
                {trackContent}
              </motion.div>
            </div>

            {/* Static wrapped list on mobile. */}
            <div className="flex flex-col gap-8 sm:hidden">
              {trackContent}
            </div>
          </>
        )}
      </div>
    </section>
  );
}