import type { Metadata } from "next";
import type { ReactNode } from "react";
import MotionProvider from "@/components/landing/MotionProvider";
import { SITE_DESCRIPTION, SITE_TITLE, getBaseUrl } from "@/lib/site";

const baseUrl = getBaseUrl();

export const metadata: Metadata = {
  metadataBase: baseUrl ?? new URL("http://localhost:3000"),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: baseUrl ? { canonical: baseUrl.toString() } : undefined,
  openGraph: {
    type: "website",
    siteName: "Writedown",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    ...(baseUrl ? { url: baseUrl.toString() } : {}),
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: { index: true, follow: true },
};

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <MotionProvider>
      <div className="landing min-h-dvh bg-night text-soft-white">{children}</div>
    </MotionProvider>
  );
}