import { NextRequest, NextResponse } from "next/server";

interface OpenverseImage {
  url?: string;
  creator?: string;
  license?: string;
  license_version?: string;
  width?: number;
  height?: number;
}

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get("q")?.trim();
  if (!query) return new NextResponse("Missing query", { status: 400 });

  try {
    const search = await fetch(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=10`,
      { signal: AbortSignal.timeout(15000) }
    );
    if (!search.ok) return new NextResponse("Search failed", { status: 502 });

    const data = (await search.json()) as { results?: OpenverseImage[] };
    const candidates = (data.results ?? []).sort((a, b) => {
      const landscapeA = (a.width ?? 0) >= (a.height ?? 0) ? 1 : 0;
      const landscapeB = (b.width ?? 0) >= (b.height ?? 0) ? 1 : 0;
      return landscapeB - landscapeA;
    });

    for (const item of candidates) {
      if (!item.url) continue;
      try {
        const image = await fetch(item.url, { signal: AbortSignal.timeout(20000) });
        if (!image.ok) continue;
        const type = image.headers.get("content-type") ?? "";
        if (!type.startsWith("image/")) continue;
        const buffer = await image.arrayBuffer();
        if (buffer.byteLength < 20000) continue;
        const credit = `Photo: ${item.creator || "Unknown"} \u00b7 ${(item.license || "").toUpperCase()} ${item.license_version || ""} \u00b7 Openverse`
          .replace(/\s+/g, " ")
          .trim();
        return new NextResponse(buffer, {
          headers: {
            "content-type": type,
            "cache-control": "public, max-age=86400",
            "x-image-credit": encodeURIComponent(credit),
          },
        });
      } catch {
        continue;
      }
    }
  } catch {
    // fall through
  }

  return new NextResponse("No image found", { status: 404 });
}
