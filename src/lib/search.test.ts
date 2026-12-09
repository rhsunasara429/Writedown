import { afterEach, describe, expect, it, vi } from "vitest";
import { searchWeb, webSearch } from "./search";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function groundingResponse(chunks: { uri: string; title: string }[]): Response {
  return jsonResponse({
    candidates: [
      {
        content: { parts: [{ text: "A short grounded summary." }] },
        groundingMetadata: {
          webSearchQueries: ["renewable energy"],
          groundingChunks: chunks.map((chunk) => ({ web: chunk })),
        },
      },
    ],
  });
}

const duckDuckGoHtml = `
<html><body>
  <a class="result__a" href="https://example.com/one">Example One</a>
  <a class="result__snippet" href="https://example.com/one">First snippet.</a>
  <a class="result__a" href="https://example.com/two">Example Two</a>
  <a class="result__snippet" href="https://example.com/two">Second snippet.</a>
</body></html>`;

const bingRss = `<?xml version="1.0" encoding="utf-8" ?><rss version="2.0"><channel>
  <item>
    <title>Green spaces &amp; health</title>
    <link>http://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;aid=1&amp;url=https%3a%2f%2fexample.com%2fhealth&amp;c=42</link>
    <description>Parks improve wellbeing.</description>
  </item>
  <item>
    <title><![CDATA[Urban trees cool cities]]></title>
    <link>http://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;aid=2&amp;url=https%3a%2f%2fexample.com%2ftrees&amp;c=43</link>
    <description>Shade reduces heat.</description>
  </item>
</channel></rss>`;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("searchWeb", () => {
  it("returns grounded Gemini sources and their summary", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      groundingResponse([
        { uri: "https://example.com/a", title: "Source A" },
        { uri: "https://example.com/b", title: "Source B" },
      ])
    );
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await searchWeb("test-key", "renewable energy", 2);

    expect(outcome.provider).toBe("gemini");
    expect(outcome.results.map((result) => result.url)).toEqual([
      "https://example.com/a",
      "https://example.com/b",
    ]);
    expect(outcome.summary).toBe("A short grounded summary.");
    expect(outcome.usage?.totalTokens).toBeNull();
    expect(outcome.failedCall).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("merges partial grounding with the scraper fallback", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      const target = String(url);
      if (target.includes("generativelanguage")) {
        return groundingResponse([{ uri: "https://grounded.example/a", title: "Grounded" }]);
      }
      return new Response(duckDuckGoHtml, { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await searchWeb("test-key", "renewable energy", 3);

    expect(outcome.provider).toBe("mixed");
    expect(outcome.results).toHaveLength(3);
    expect(outcome.results[0].url).toBe("https://grounded.example/a");
    expect(outcome.failedCall).toBeNull();
  });

  it("falls back to Bing News RSS when grounding and DuckDuckGo fail", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        const target = String(url);
        if (target.includes("generativelanguage")) {
          return new Response("busy", { status: 503 });
        }
        if (target.includes("bing.com")) {
          return new Response(bingRss, { status: 200 });
        }
        return new Response("", { status: 202 });
      })
    );

    const outcome = await searchWeb("test-key", "urban green space health", 2);

    expect(outcome.provider).toBe("bing");
    expect(outcome.failedCall?.errorCategory).toBe("unavailable");
    expect(outcome.results.map((result) => result.url)).toEqual([
      "https://example.com/health",
      "https://example.com/trees",
    ]);
    expect(outcome.results[0].title).toBe("Green spaces & health");
  });

  it("records a provider failure instead of throwing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        if (String(url).includes("generativelanguage")) {
          return new Response("busy", { status: 503 });
        }
        return new Response("", { status: 202 });
      })
    );

    const outcome = await searchWeb("test-key", "renewable energy", 4);

    expect(outcome.results).toEqual([]);
    expect(outcome.provider).toBe("duckduckgo");
    expect(outcome.failedCall?.errorCategory).toBe("unavailable");
  });
});

describe("webSearch", () => {
  it("returns no results for a 202 challenge page", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 202 })));

    await expect(webSearch("renewable energy")).resolves.toEqual([]);
  });

  it("decodes Bing apiclick links to the real article URLs", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        const target = String(url);
        if (target.includes("bing.com")) {
          return new Response(bingRss, { status: 200 });
        }
        return new Response("", { status: 202 });
      })
    );

    const results = await webSearch("urban green space health");

    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({
      title: "Green spaces & health",
      url: "https://example.com/health",
      snippet: "Parks improve wellbeing.",
    });
    expect(results[1]).toMatchObject({
      title: "Urban trees cool cities",
      url: "https://example.com/trees",
    });
  });

  it("retries with a shortened topic query when the verbose query finds nothing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        const target = new URL(String(url));
        if (target.hostname.includes("bing.com")) {
          const q = target.searchParams.get("q") ?? "";
          // Bing News RSS returns no items for long sentence-like queries.
          if (q.split(/\s+/).filter(Boolean).length > 8) {
            return new Response("<rss><channel></channel></rss>", {
              status: 200,
            });
          }
          return new Response(bingRss, { status: 200 });
        }
        return new Response("", { status: 202 });
      })
    );

    const results = await webSearch(
      "Search the web for two recent, credible sources on the health effects of urban green spaces. Summarize each source in two sentences and include the links."
    );

    expect(results.map((result) => result.url)).toEqual([
      "https://example.com/health",
      "https://example.com/trees",
    ]);
  });

  it("parses real result links from the DuckDuckGo HTML", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(duckDuckGoHtml, { status: 200 }))
    );

    const results = await webSearch("renewable energy");

    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({
      title: "Example One",
      url: "https://example.com/one",
      snippet: "First snippet.",
    });
  });
});
