/**
 * Challenge links: share a session's seed so classmates get the same hidden law and race on it.
 * The link carries only a scrambled seed. The law is derived from the seed inside the lab, exactly
 * as for any session, so the link never names the law, its constants or anything readable about it.
 */
import type { Mode } from "@/lib/session/types";
import type { WorldId } from "@/lib/sim/types";

const XOR = 0x5bd1e995;
const MUL = 0x9e3779b1; // odd, so it has an inverse mod 2^32
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford base 32: no I, L, O, U
const BODY = 7; // 32^7 > 2^32

/** Inverse of an odd number mod 2^32 (Newton's method). */
function inverse32(a: number): number {
  let x = a;
  for (let i = 0; i < 5; i++) x = Math.imul(x, 2 - Math.imul(a, x));
  return x >>> 0;
}
const MUL_INV = inverse32(MUL);

function checkChar(body: string): string {
  let h = 7;
  for (const ch of body) h = (Math.imul(h, 31) + ALPHABET.indexOf(ch)) >>> 0;
  return ALPHABET[h % 32]!;
}

/** Seed → "XXXX-XXXX": 7 scrambled base-32 characters and 1 check character. */
export function encodeChallenge(seed: number): string {
  let x = (Math.imul((seed >>> 0) ^ XOR, MUL) >>> 0) as number;
  let body = "";
  for (let i = 0; i < BODY; i++) {
    body = ALPHABET[x % 32]! + body;
    x = Math.floor(x / 32);
  }
  const code = body + checkChar(body);
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Code → seed, or null if it is malformed or fails the check (a typo). Case and dashes don't matter. */
export function decodeChallenge(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const code = raw
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  if (code.length !== BODY + 1 || [...code].some((ch) => !ALPHABET.includes(ch))) return null;
  const body = code.slice(0, BODY);
  if (checkChar(body) !== code[BODY]) return null;
  let x = 0;
  for (const ch of body) x = x * 32 + ALPHABET.indexOf(ch);
  if (x > 0xffffffff) return null;
  return ((Math.imul(x >>> 0, MUL_INV) >>> 0) ^ XOR) >>> 0;
}

export function challengePath(worldId: WorldId, seed: number): string {
  return `/lab/${worldId}?challenge=${encodeChallenge(seed)}`;
}

export type LabRequest = { mode: Mode; challengeSeed: number | null; badChallenge: boolean };

/**
 * What the lab URL asks for. Judge mode wins over a challenge (judge mode is a fixed Drop Tower
 * session and must keep working exactly as before); elsewhere the judge flag is ignored.
 */
export function readLabRequest(params: { get(name: string): string | null }, worldId: WorldId): LabRequest {
  if (params.get("mode") === "judge" && worldId === "drop-tower") return { mode: "judge", challengeSeed: null, badChallenge: false };
  const raw = params.get("challenge");
  const challengeSeed = decodeChallenge(raw);
  return { mode: "normal", challengeSeed, badChallenge: raw !== null && challengeSeed === null };
}
