import { mkdirSync } from "node:fs";
import { join } from "node:path";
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
//
// On Windows, workerd also fails to create that temp store under the user
// %TEMP% ("CreateDirectory: #5 Access is denied.; path = miniflare-email-store"),
// which leaves `next dev` serving pages while every Cloudflare binding is
// dead. Pointing TEMP/TMP at a project-local directory (already gitignored
// under .wrangler/) before Miniflare starts avoids the user temp dir entirely.
function applyProjectLocalTempForDev() {
  if (process.platform !== "win32") return;
  const tmpDir = join(process.cwd(), ".wrangler", "tmp");
  mkdirSync(tmpDir, { recursive: true });
  process.env.TEMP = tmpDir;
  process.env.TMP = tmpDir;
}

const withConfig = (phase: string): NextConfig => {
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    applyProjectLocalTempForDev();
    void initOpenNextCloudflareForDev();
  }
  return nextConfig;
};

export default withConfig;
