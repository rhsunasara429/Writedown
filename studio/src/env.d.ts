import type { D1Database } from "@cloudflare/workers-types";

declare global {
  interface CloudflareEnv {
    DB: D1Database;
    GEMINI_API_KEY?: string;
  }
}

export {};
