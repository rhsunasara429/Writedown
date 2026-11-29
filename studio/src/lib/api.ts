import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export function getDeviceId(req: NextRequest): string {
  return req.headers.get("x-device-id")?.trim() ?? "";
}

export async function getApiKey(req: NextRequest): Promise<string> {
  const header = req.headers.get("x-gemini-key")?.trim();
  if (header) return header;
  const { env } = await getCloudflareContext({ async: true });
  return env.GEMINI_API_KEY?.trim() ?? "";
}

export function jsonError(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}
