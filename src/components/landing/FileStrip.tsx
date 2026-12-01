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
    <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-lime/30 bg-accent-lime/10 px-2.5 py-1.5 text-xs font-medium text-accent-lime">
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

function ChipGroup({ title, chips }: { title: string; chips: ChipType[] }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="shrink-0 text-xs font-semibold uppercase tracking-[0.1em] text-night-muted">
        {title}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {chips.map((type) => (
          <Chip key={type} type={type} />
        ))}
      </div>
    </div>
  );
}

export default function FileStrip() {
  const bringChips: ChipType[] = ["pdf", "docx", "txt", "md"];
  const leaveChips: ChipType[] = ["pptx", "docx"];

  const trackContent = (
    <>
      <ChipGroup title="Bring the files you already use" chips={bringChips} />
      <ChipGroup title="Leave with work you can submit" chips={leaveChips} />
    </>
  );

  // Two identical halves. Each half is wider than the widest container, so
  // translating by -50% loops seamlessly even on a 1920px display.
  const marqueeHalf = (
    <div className="flex shrink-0 items-center gap-10 pr-10">
      {trackContent}
      {trackContent}
    </div>
  );

  return (
    <section
      aria-labelledby="file-strip-heading"
      className="border-t border-night-line/50 bg-night-soft px-4 py-14 sm:px-6 lg:px-8"
    >
      <h2 id="file-strip-heading" className="sr-only">
        Supported file formats
      </h2>

      <div className="mx-auto max-w-7xl">
        <p className="sr-only">
          Bring PDF, DOCX, TXT, or Markdown files. Leave with PPTX slide decks
          and DOCX reports.
        </p>

        {/*
         * Desktop ambient marquee. It is purely decorative, so it is hidden
         * from assistive tech; the static list below carries the meaning.
         * Under reduced motion the marquee disappears and the static list
         * takes over at every size.
         */}
        <div
          aria-hidden="true"
          className="relative hidden overflow-hidden motion-safe:sm:flex"
        >
          <div className="animate-landing-marquee flex w-max [will-change:transform]">
            {marqueeHalf}
            {marqueeHalf}
          </div>
        </div>

        <div className="flex flex-col gap-6 motion-safe:sm:hidden">
          {trackContent}
        </div>
      </div>
    </section>
  );
}
