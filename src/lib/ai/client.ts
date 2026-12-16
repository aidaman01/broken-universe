import "server-only";
import { GoogleGenAI, ThinkingLevel, type ThinkingConfig } from "@google/genai";

/**
 * The only place that talks to an AI provider. Swap the provider here without touching the routes.
 * Configuration comes from server-side environment variables only; nothing is hardcoded.
 */

export const AI_TIMEOUT_MS = 6000;

export function aiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  return client;
}

/**
 * These are short, simple tasks, and default thinking pushed some calls past the timeout.
 * Gemini 3 models take a thinking level (minimal is enough here); 2.x Flash models take a token budget (0 turns it off).
 */
export function thinkingFor(model: string): ThinkingConfig | undefined {
  if (/^gemini-[3-9]/.test(model)) return { thinkingLevel: ThinkingLevel.MINIMAL };
  if (/^gemini-2\.5-flash/.test(model)) return { thinkingBudget: 0 };
  return undefined;
}

type Request = { system: string; prompt: string; timeoutMs?: number; temperature?: number };

async function generate(req: Request, json?: { schema: unknown }): Promise<string> {
  if (!aiConfigured()) throw new Error("AI not configured");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? AI_TIMEOUT_MS);
  const started = Date.now();
  try {
    const model = process.env.GEMINI_MODEL!;
    const thinkingConfig = thinkingFor(model);
    const response = await getClient().models.generateContent({
      model,
      contents: req.prompt,
      config: {
        systemInstruction: req.system,
        temperature: req.temperature ?? 0.4,
        abortSignal: controller.signal,
        ...(thinkingConfig ? { thinkingConfig } : {}),
        ...(json ? { responseMimeType: "application/json", responseJsonSchema: json.schema } : {}),
      },
    });
    const usage = response.usageMetadata;
    // Numbers only, never content: latency and token counts help tune the timeout and thinking level.
    console.info(
      `ai: ${Date.now() - started} ms, prompt ${usage?.promptTokenCount ?? "?"}, thoughts ${usage?.thoughtsTokenCount ?? 0}, output ${usage?.candidatesTokenCount ?? "?"}`,
    );
    const text = response.text;
    if (!text) throw new Error("Empty AI response");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/** A short, safe description of an AI failure for logs: the error name and HTTP status, never content. */
export function describeAiError(error: unknown): string {
  if (!(error instanceof Error)) return "unknown";
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? `${error.name} ${status}` : error.name;
}

/** Plain text completion. Throws on any failure or timeout; callers fall back to code. */
export function generateText(req: Request): Promise<string> {
  return generate(req);
}

/** JSON-mode completion against a JSON schema. Returns parsed JSON; callers must validate it. */
export async function generateJson(req: Request & { schema: unknown }): Promise<unknown> {
  const text = await generate(req, { schema: req.schema });
  return JSON.parse(text);
}
