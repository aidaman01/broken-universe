/**
 * Safety filter for every coach nudge, whatever wrote it. A nudge must be a single short question that
 * says nothing about how any variable affects any result. Anything else is replaced by a template.
 */

export const MAX_WORDS = 30;

/** Phrases that state or hint at a law. Matched case-insensitively. */
export const CLAIM_PHRASES = [
  "the law is",
  "the answer is",
  "the rule is",
  "the pattern is",
  "hidden law",
  "secret",
  "depends on",
  "is caused by",
  "caused by",
  "is proportional",
  "proportional to",
  "inversely",
  "the real law",
  "the broken law",
  "is the key",
  "makes it fall",
  "makes it swing",
  "makes it slide",
  "is what matters",
  "doesn't matter",
  "does not matter",
  "has no effect",
  "no effect on",
];

export type SafetyResult = { ok: true; text: string } | { ok: false; reason: string };

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function checkNudge(raw: string, runNumbers: ReadonlySet<number> | readonly number[]): SafetyResult {
  const runs = runNumbers instanceof Set ? runNumbers : new Set(runNumbers as readonly number[]);
  const text = raw.trim().replace(/^["'“”]+|["'“”]+$/g, "").trim();
  if (!text) return { ok: false, reason: "empty" };
  if (countWords(text) > MAX_WORDS) return { ok: false, reason: "too long" };
  if (!text.endsWith("?")) return { ok: false, reason: "not a question" };
  if (/[\r\n]/.test(text)) return { ok: false, reason: "multiple lines" };
  const lowerText = text.toLowerCase().replace(/[’]/g, "'");
  const phrase = CLAIM_PHRASES.find((p) => lowerText.includes(p));
  if (phrase) return { ok: false, reason: `claim phrase: ${phrase}` };
  // Any number must be a run number that exists in the log.
  for (const match of text.matchAll(/\d+(?:[.,]\d+)?/g)) {
    const token = match[0];
    if (!/^\d+$/.test(token) || !runs.has(Number(token))) return { ok: false, reason: `number not a run: ${token}` };
  }
  // No emoji.
  if (/\p{Extended_Pictographic}/u.test(text)) return { ok: false, reason: "emoji" };
  return { ok: true, text };
}
