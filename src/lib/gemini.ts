export interface GeminiPart {
  text?: string;
  functionCall?: { name: string; args?: Record<string, unknown> };
  functionResponse?: { name: string; response: Record<string, unknown> };
  thought?: boolean;
}

export interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

export interface GeminiTool {
  functionDeclarations: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  }[];
}

interface GenerateOptions {
  apiKey: string;
  contents: GeminiContent[];
  system?: string;
  tools?: GeminiTool[];
  json?: boolean;
  temperature?: number;
}

// Ordered by availability: the first three respond consistently today, while
// the newer flash models are kept as fallbacks for when they roll out.
const MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
];

async function callModel(
  model: string,
  body: Record<string, unknown>,
  apiKey: string
): Promise<GeminiPart[]> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) {
    throw new Error(`${model}: ${res.status}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: GeminiPart[] } }[];
  };
  const parts = data.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts) || !parts.length) {
    throw new Error(`${model}: empty response`);
  }
  return parts.filter((part) => !part.thought);
}

export async function geminiGenerate(options: GenerateOptions): Promise<GeminiPart[]> {
  const body: Record<string, unknown> = { contents: options.contents };
  if (options.system) {
    body.systemInstruction = { parts: [{ text: options.system }] };
  }
  if (options.tools?.length) {
    body.tools = options.tools;
  }
  const generationConfig: Record<string, unknown> = {};
  if (options.json) generationConfig.responseMimeType = "application/json";
  if (options.temperature !== undefined) generationConfig.temperature = options.temperature;
  if (Object.keys(generationConfig).length) {
    body.generationConfig = generationConfig;
  }

  const messages: string[] = [];

  for (const model of MODELS) {
    try {
      return await callModel(model, body, options.apiKey);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      messages.push(message);
      if (/: (401|403)\b/.test(message)) break;
    }
  }

  if (messages.some((message) => /: (401|403)\b/.test(message))) {
    throw new Error(
      "Writedown AI is temporarily unavailable. Please try again in a moment."
    );
  }
  if (messages.some((message) => /: (429|503)\b/.test(message))) {
    throw new Error(
      "Writedown AI is busy right now. Please try again in a minute."
    );
  }
  if (messages.some((message) => /: 400\b/.test(message))) {
    throw new Error(
      "The AI could not process that request. Try rephrasing it."
    );
  }
  throw new Error("Writedown AI is unavailable right now. Please try again.");
}

export function parseJsonLoose(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned);
}
