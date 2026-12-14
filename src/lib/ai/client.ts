import "server-only";
import { GoogleGenAI } from "@google/genai";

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

type Request = { system: string; prompt: string; timeoutMs?: number; temperature?: number };

async function generate(req: Request, json?: { schema: unknown }): Promise<string> {
  if (!aiConfigured()) throw new Error("AI not configured");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? AI_TIMEOUT_MS);
  try {
    const response = await getClient().models.generateContent({
      model: process.env.GEMINI_MODEL!,
      contents: req.prompt,
      config: {
        systemInstruction: req.system,
        temperature: req.temperature ?? 0.4,
        abortSignal: controller.signal,
        ...(json ? { responseMimeType: "application/json", responseJsonSchema: json.schema } : {}),
      },
    });
    const text = response.text;
    if (!text) throw new Error("Empty AI response");
    return text;
  } finally {
    clearTimeout(timer);
  }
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
