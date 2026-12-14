import type { z } from "zod";

/** Protect the free AI tier: 20 requests per minute per IP per route, bodies up to 8 KB. */
export const RATE_LIMIT = 20;
export const RATE_WINDOW_MS = 60_000;
export const MAX_BODY_BYTES = 8 * 1024;

const hits = new Map<string, number[]>();

/** In-memory sliding window. Good enough for one serverless instance; resets on cold start. */
export function rateLimited(key: string, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    // Drop stale keys so the map cannot grow without bound.
    for (const [k, times] of hits) if (times.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(k);
  }
  return false;
}

export function resetRateLimits() {
  hits.clear();
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/** Rate limit, size limit, JSON parse and schema validation. Returns the parsed input or an error response. */
export async function readInput<S extends z.ZodType>(
  request: Request,
  route: string,
  schema: S,
): Promise<{ ok: true; data: z.infer<S> } | { ok: false; response: Response }> {
  if (rateLimited(`${route}:${clientIp(request)}`)) {
    return { ok: false, response: json({ error: "Too many requests. Try again in a minute." }, 429) };
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return { ok: false, response: json({ error: "Request too large." }, 413) };
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return { ok: false, response: json({ error: "Request too large." }, 413) };
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return { ok: false, response: json({ error: "Invalid JSON." }, 400) };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return { ok: false, response: json({ error: "Invalid input." }, 400) };
  return { ok: true, data: parsed.data };
}
