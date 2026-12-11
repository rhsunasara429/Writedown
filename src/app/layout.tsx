import type { Metadata, Viewport } from "next";
import { EB_Garamond, Inter } from "next/font/google";
import "./globals.css";

/* ElevenLabs type (DESIGN.md): Inter carries body/nav/buttons. Display is
   Waldenburg Light at 300 — licensed, so EB Garamond is the documented
   open-source substitute (see the font-substitute note in DESIGN.md).
   Google's EB Garamond variable axis starts at 400, so load it variable
   (no weight list) and let font-display's 300 request settle on the
   lightest grade served. */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const displaySerif = EB_Garamond({
  variable: "--font-display-serif",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Writedown — Build your own AI agents for academic tasks",
  description:
    "Build reusable AI agents for presentations, reports, study, and research. Completely free during beta.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0a09" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${displaySerif.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="h-full">
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('studio-theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark')}}catch(e){}`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
