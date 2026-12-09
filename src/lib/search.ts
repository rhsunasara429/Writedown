import {
  GeminiCallContext,
  geminiGenerate,
  getGeminiFailureFromError,
} from "./gemini";
import type { GeminiFailedCall, GeminiUsage } from "./types";

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export type SearchProvider = "gemini" | "duckduckgo" | "bing" | "mixed";

export interface WebSearchOutcome {
  results: SearchResult[];
  summary: string;
  provider: SearchProvider;
  usage: GeminiUsage | null;
  failedCall: GeminiFailedCall | null;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&hellip;/g, "…")
    .replace(/&#(\d+);/g, (_match, code: string) =>
      String.fromCharCode(Number(code))
    )
    .replace(/&amp;/g, "&");
}

function stripTags(value: string): string {
  const text = value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  return decodeEntities(text.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function decodeUrl(href: string): string {
  const cleaned = decodeEntities(href.trim());
  // DuckDuckGo wraps result links with a uddg= redirect parameter.
  const ddg = cleaned.match(/[?&]uddg=([^&]+)/);
  if (ddg) {
    try {
      return decodeURIComponent(ddg[1]);
    } catch {
      return cleaned;
    }
  }
  // Bing News RSS wraps article links in an apiclick redirect carrying the
  // real target in its url= parameter.
  const bing = cleaned.match(/[?&]url=([^&]+)/);
  if (bing) {
    try {
      const target = decodeURIComponent(bing[1]);
      if (/^https?:\/\//i.test(target)) return target;
    } catch {
      return cleaned;
    }
  }
  return cleaned.startsWith("//") ? `https:${cleaned}` : cleaned;
}

function uniqueResults(results: SearchResult[]): SearchResult[] {
  const seen = new Set<string>();
  return results.filter((result) => {
    const key = result.url.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function titleFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function parseDuckDuckGo(html: string, limit = 10): SearchResult[] {
  const linkPatterns = [
    /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi,
    /<a[^>]*class="result-link"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi,
  ];
  const snippetPatterns = [
    /<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/gi,
    /<td[^>]*class="result-snippet"[^>]*>([\s\S]*?)<\/td>/gi,
  ];

  const snippets: string[] = [];
  for (const pattern of snippetPatterns) {
    let snippetMatch: RegExpExecArray | null;
    while ((snippetMatch = pattern.exec(html)) !== null) {
      snippets.push(stripTags(snippetMatch[1]));
    }
  }

  for (const pattern of linkPatterns) {
    const results: SearchResult[] = [];
    let linkMatch: RegExpExecArray | null;
    let index = 0;
    while ((linkMatch = pattern.exec(html)) !== null && results.length < limit) {
      const title = stripTags(linkMatch[2]);
      if (!title) {
        index += 1;
        continue;
      }
      results.push({
        title,
        url: decodeUrl(linkMatch[1]),
        snippet: snippets[index] ?? "",
      });
      index += 1;
    }
    if (results.length) return results;
  }

  return [];
}

function xmlField(block: string, tag: string): string {
  const match = block.match(
    new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`)
  );
  if (!match) return "";
  return match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
}

function parseRssItems(xml: string, limit = 10): SearchResult[] {
  const results: SearchResult[] = [];
  const itemPattern = /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi;
  let item: RegExpExecArray | null;
  while ((item = itemPattern.exec(xml)) !== null && results.length < limit) {
    const block = item[1];
    const title = stripTags(xmlField(block, "title"));
    const rawLink = xmlField(block, "link");
    if (!title || !rawLink) continue;
    results.push({
      title,
      url: decodeUrl(rawLink),
      snippet: stripTags(xmlField(block, "description")),
    });
  }
  return results;
}

const SEARCH_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
};

/**
 * News RSS search returns no items for long, sentence-like queries, and model
 * generated queries often copy the student's whole request. Reduce a query to
 * its topic phrase so the scrapers can actually match it.
 */
function conciseSearchQuery(query: string): string {
  let text = query.replace(/\s+/g, " ").trim();
  text = text.replace(
    /\b(search\s+the\s+web\s+for|search\s+for|look\s+up|find|research|gather|give\s+me|show\s+me|please)\b/gi,
    " "
  );
  const cut = text.search(
    /\b(summarize|summarise|include|compare|list|provide|cite|return|explain|describe|tell\s+me)\b/i
  );
  if (cut > 0) text = text.slice(0, cut);
  text = text.replace(
    /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:(?:recent|credible|current|academic|reliable|scholarly)[,\s]+)*(?:sources?|articles?|references?|links?|studies|papers?)\s*(?:on|about)?\b/gi,
    " "
  );
  text = text.replace(/[.,;:]+/g, " ").replace(/^\s*(on|about|for)\s+/i, "");
  const words = text.split(/\s+/).filter(Boolean);
  return words.slice(0, 8).join(" ") || query.slice(0, 80).trim();
}

/**
 * Scraper fallback used when Gemini grounding fails or returns too few links.
 * Tries DuckDuckGo HTML first, then Bing News RSS (DuckDuckGo often answers
 * automated requests with an empty 202 challenge page). If a verbose query
 * returns nothing, it retries with a shortened topic query. Every URL
 * returned here comes from a real result item; nothing is synthesized.
 */
async function fallbackSearch(
  query: string,
  limit: number
): Promise<{ results: SearchResult[]; providers: SearchProvider[] }> {
  const concise = conciseSearchQuery(query);
  const shortest = concise.split(/\s+/).slice(0, 5).join(" ");
  const variants = [...new Set([query.trim(), concise, shortest])].filter(
    Boolean
  );

  const collected: SearchResult[] = [];
  const providers: SearchProvider[] = [];

  for (const variant of variants) {
    if (uniqueResults(collected).length >= limit) break;
    const encoded = encodeURIComponent(variant);
    const endpoints: {
      provider: SearchProvider;
      url: string;
      parse: (text: string) => SearchResult[];
    }[] = [
      {
        provider: "duckduckgo",
        url: `https://html.duckduckgo.com/html/?q=${encoded}`,
        parse: (text) => parseDuckDuckGo(text, limit),
      },
      {
        provider: "duckduckgo",
        url: `https://lite.duckduckgo.com/lite/?q=${encoded}`,
        parse: (text) => parseDuckDuckGo(text, limit),
      },
      {
        provider: "bing",
        url: `https://www.bing.com/news/search?q=${encoded}&format=rss`,
        parse: (text) => parseRssItems(text, limit),
      },
    ];

    for (const endpoint of endpoints) {
      if (uniqueResults(collected).length >= limit) break;
      try {
        const res = await fetch(endpoint.url, {
          headers: SEARCH_HEADERS,
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) continue;
        const found = endpoint.parse(await res.text());
        if (!found.length) continue;
        if (!providers.includes(endpoint.provider)) {
          providers.push(endpoint.provider);
        }
        collected.push(...found);
      } catch {
        // Try the next endpoint.
      }
    }

    // Continue through query variants until the requested count is met:
    // a single concise query may return fewer items than requested, and a
    // shorter variant often surfaces additional distinct results.
  }

  return { results: uniqueResults(collected).slice(0, limit), providers };
}

export async function webSearch(
  query: string,
  limit = 10
): Promise<SearchResult[]> {
  const { results } = await fallbackSearch(query, limit);
  return results;
}

/**
 * Searches with Gemini's built-in Google Search grounding. The grounding
 * metadata gives us real source URLs, and the model text gives us the summary.
 * This runs as its own request because built-in tools cannot be combined with
 * function declarations in the same call.
 */
export async function groundedSearch(
  apiKey: string,
  query: string,
  count: number,
  call?: GeminiCallContext
): Promise<{
  results: SearchResult[];
  summary: string;
  usage: GeminiUsage;
}> {
  const { parts, usage, grounding } = await geminiGenerate({
    apiKey,
    system: `You are a research search engine for a college student. Find ${count} recent, credible, citable sources about the request. Return a concise summary of what the sources say. Do not invent facts or URLs. Prefer primary sources, academic journals, government data, and reputable news.`,
    contents: [{ role: "user", parts: [{ text: query }] }],
    tools: [{ googleSearch: {} }],
    temperature: 0.2,
    maxOutputTokens: 1536,
    ...call,
    callType: "chat",
  });

  const summary = parts
    .map((part) => part.text ?? "")
    .join("\n")
    .trim();

  const results = uniqueResults(
    (grounding?.chunks ?? []).map((chunk) => ({
      title: chunk.title || titleFromUrl(chunk.uri),
      url: chunk.uri,
      snippet: "",
    }))
  ).slice(0, count);

  if (!results.length && summary) {
    const urls = summary.match(/https?:\/\/[^\s)\]"'<>]+/g) ?? [];
    for (const url of urls) {
      results.push({ title: titleFromUrl(url), url, snippet: "" });
      if (results.length >= count) break;
    }
  }

  return { results: uniqueResults(results), summary, usage };
}

/**
 * Primary search path: Gemini grounding. Falls back to the web scrapers
 * (DuckDuckGo, then Bing News RSS) when grounding is unavailable or returns
 * no usable links. A failed grounding call is returned so the runtime can
 * record it instead of hiding it.
 */
export async function searchWeb(
  apiKey: string,
  query: string,
  count = 4,
  call?: GeminiCallContext
): Promise<WebSearchOutcome> {
  let failedCall: GeminiFailedCall | null = null;
  let groundedResults: SearchResult[] = [];
  let summary = "";
  let usage: GeminiUsage | null = null;

  try {
    const grounded = await groundedSearch(apiKey, query, count, call);
    groundedResults = grounded.results;
    summary = grounded.summary;
    usage = grounded.usage;
    if (groundedResults.length >= count) {
      return {
        results: groundedResults.slice(0, count),
        summary,
        provider: "gemini",
        usage,
        failedCall: null,
      };
    }
  } catch (error) {
    failedCall = getGeminiFailureFromError(error);
  }

  // Merge with the scrapers when grounding returned fewer links than
  // requested. The grounded links come first because they are tied to real
  // citations.
  const fallback = await fallbackSearch(query, count);
  const results = uniqueResults([...groundedResults, ...fallback.results]).slice(
    0,
    count
  );

  let provider: SearchProvider;
  if (groundedResults.length && fallback.results.length) {
    provider = "mixed";
  } else if (groundedResults.length) {
    provider = "gemini";
  } else if (fallback.providers.length === 1) {
    provider = fallback.providers[0];
  } else if (fallback.providers.length > 1) {
    provider = "mixed";
  } else {
    provider = "duckduckgo";
  }

  return {
    results,
    summary,
    provider,
    usage,
    failedCall,
  };
}
