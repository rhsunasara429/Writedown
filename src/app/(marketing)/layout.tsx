import type { ReactNode } from "react";
import MotionProvider from "@/components/landing/MotionProvider";

export default function MarketingLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <MotionProvider>
      <div className="landing min-h-dvh bg-night text-soft-white">{children}</div>
    </MotionProvider>
  );
}
