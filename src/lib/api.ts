import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

async function serverKey(): Promise<string> {
  let key = "";
  try {
    const { env } = await getCloudflareContext({ async: true });
    key = env.GEMINI_API_KEY?.trim() ?? "";
  } catch {
    key = "";
  }
  return key || process.env.GEMINI_API_KEY?.trim() || "";
}

/**
 * Writedown includes AI for every account, so all requests use the shared
 * server-side key. Users are never asked to provide their own key.
 */
export async function getApiKey(): Promise<string> {
  return serverKey();
}

export async function isServerKeyConfigured(): Promise<boolean> {
  return Boolean(await serverKey());
}

export function jsonError(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}
