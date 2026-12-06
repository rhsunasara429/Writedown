import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// `initOpenNextCloudflareForDev` starts a local Miniflare/workerd instance so
// server code can reach Cloudflare bindings while running `next dev`. It is
// not needed for `next build`/`next start`, and starting it during a build can
// fail on machines where workerd cannot create its temporary email store
// (e.g. Windows "Access is denied" under %LocalAppData%\Temp). Next config
// functions receive the current phase, so initialise the dev proxy only when
// the dev server is actually starting.
const withConfig = (phase: string): NextConfig => {
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    void initOpenNextCloudflareForDev();
  }
  return nextConfig;
};

export default withConfig;
