import type { D1Database } from "@cloudflare/workers-types";

declare global {
  interface CloudflareEnv {
    DB: D1Database;
    GEMINI_API_KEY?: string;
    GUEST_IP_HMAC_SECRET?: string;
    GUEST_CREATION_LIMIT_PER_IP?: string;
    GUEST_CREATION_WINDOW_HOURS?: string;
  }
}

export {};
