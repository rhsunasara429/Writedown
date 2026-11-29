export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="12" fill="#101018" />
      <path
        d="M9 13.5 14.3 27l5.7-10 5.7 10L31 13.5"
        stroke="#D7F75B"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="31" cy="10" r="2.2" fill="#FF7A59" />
    </svg>
  );
}

export default function Brand({
  className = "",
  markClassName = "h-9 w-9",
  showWordmark = true,
  wordmarkClassName = "text-ink",
}: {
  className?: string;
  markClassName?: string;
  showWordmark?: boolean;
  wordmarkClassName?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className={markClassName} />
      {showWordmark && (
        <span
          className={`font-display text-[1.35rem] leading-none font-bold tracking-[-0.03em] ${wordmarkClassName}`}
        >
          writedown
        </span>
      )}
    </span>
  );
}
