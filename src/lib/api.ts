import { NextRequest, NextResponse } from "next/server";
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

export async function getApiKey(req: NextRequest): Promise<string> {
  const header = req.headers.get("x-gemini-key")?.trim();
  if (header) return header;
  return serverKey();
}

export async function isServerKeyConfigured(): Promise<boolean> {
  return Boolean(await serverKey());
}

export function jsonError(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}
