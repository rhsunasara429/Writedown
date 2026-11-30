import type { ReactNode } from "react";

export default function MarketingLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="landing min-h-dvh bg-night text-soft-white">{children}</div>
  );
}
