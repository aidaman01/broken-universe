import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as coachPOST } from "@/app/api/coach/route";
import { POST as gradePOST } from "@/app/api/grade-statement/route";
import { POST as hypothesisPOST } from "@/app/api/hypothesis/route";
import { MAX_BODY_BYTES, RATE_LIMIT, resetRateLimits } from "@/lib/api/guard";
import { CoachInputSchema, HypothesisInputSchema } from "@/lib/api/schemas";

const post = (body: unknown, ip = "1.1.1.1") =>
  new Request("http://localhost/api", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const coachBody = {
  detectorId: "MULTI_CHANGE",
  worldId: "drop-tower",
  controls: ["mass", "height", "colour", "size"],
  outputs: ["fallTime", "impactSpeed"],
  rows: [
    { number: 1, setup: { mass: 1, height: 10, colour: "red", size: "small" }, outputs: { fallTime: 1.43, impactSpeed: 14 } },
    { number: 2, setup: { mass: 3, height: 25, colour: "red", size: "small" }, outputs: { fallTime: 2.3, impactSpeed: 19 } },
  ],
};
const hypothesisBody = { text: "Heavier balls fall faster", worldId: "drop-tower", controls: ["mass", "height", "colour", "size"], outputs: ["fallTime", "impactSpeed"] };

const saved = { key: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL };
beforeEach(() => {
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
  resetRateLimits();
});
afterEach(() => {
  if (saved.key) process.env.GEMINI_API_KEY = saved.key;
  if (saved.model) process.env.GEMINI_MODEL = saved.model;
});

describe("invariant 2: the AI routes never receive the hidden law", () => {
  it("input schemas have no law fields", () => {
    expect(Object.keys(CoachInputSchema.shape).sort()).toEqual(["controls", "detectorId", "hypothesisText", "outputs", "rows", "worldId"]);
    expect(Object.keys(HypothesisInputSchema.shape).sort()).toEqual(["controls", "outputs", "text", "worldId"]);
  });

  it("rejects requests that try to send the law id or parameters", async () => {
    expect((await coachPOST(post({ ...coachBody, lawId: "D1" }))).status).toBe(400);
    expect((await coachPOST(post({ ...coachBody, lawParams: { L: 20 } }))).status).toBe(400);
    expect((await hypothesisPOST(post({ ...hypothesisBody, lawId: "D1" }))).status).toBe(400);
    const rowWithLaw = { ...coachBody, rows: [{ ...coachBody.rows[0], lawId: "D1" }] };
    expect((await coachPOST(post(rowWithLaw))).status).toBe(400);
  });
});

describe("invariant 5: works with no API key", () => {
  it("coach tells the client to use its template", async () => {
    const res = await coachPOST(post(coachBody));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ source: "fallback" });
  });

  it("hypothesis falls back to the rule-based parser", async () => {
    const res = await hypothesisPOST(post(hypothesisBody));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ source: "rules", parsed: { variable: "mass", outcome: "fallTime", relation: "negative", testable: true } });
  });
});

describe("statement grading (after the test)", () => {
  it("returns no grade without a key", async () => {
    const res = await gradePOST(post({ lawId: "D1", statement: "Gravity is weaker higher up" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ source: "none" });
  });

  it("accepts the control world C0", async () => {
    const res = await gradePOST(post({ lawId: "C0", statement: "Nothing is broken" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ source: "none" });
  });

  it("rejects unknown laws and extra fields", async () => {
    expect((await gradePOST(post({ lawId: "Z9", statement: "x" }))).status).toBe(400);
    expect((await gradePOST(post({ lawId: "D1", statement: "x", params: { L: 20 } }))).status).toBe(400);
  });
});

describe("free-tier protection", () => {
  it("limits each route to 20 requests per minute per IP", async () => {
    for (let i = 0; i < RATE_LIMIT; i++) expect((await coachPOST(post(coachBody, "9.9.9.9"))).status).toBe(200);
    expect((await coachPOST(post(coachBody, "9.9.9.9"))).status).toBe(429);
    // Another IP and another route are unaffected.
    expect((await coachPOST(post(coachBody, "8.8.8.8"))).status).toBe(200);
    expect((await hypothesisPOST(post(hypothesisBody, "9.9.9.9"))).status).toBe(200);
  });

  it("rejects bodies over 8 KB and invalid JSON", async () => {
    const big = { ...hypothesisBody, text: "x".repeat(MAX_BODY_BYTES) };
    expect((await hypothesisPOST(post(big))).status).toBe(413);
    expect((await hypothesisPOST(post("{not json"))).status).toBe(400);
    expect((await hypothesisPOST(post({ ...hypothesisBody, text: "" }))).status).toBe(400);
  });
});

describe("hypothesis JSON schema", () => {
  it("limits variable and outcome to this world's ids or null", async () => {
    const { hypothesisJsonSchema } = await import("@/lib/ai/prompts");
    const s = hypothesisJsonSchema(["mass", "height"], ["fallTime"]);
    expect(s.properties.variable.anyOf[0].enum).toEqual(["mass", "height"]);
    expect(s.properties.outcome.anyOf[0].enum).toEqual(["fallTime"]);
    expect(s.properties.variable.anyOf[1]).toEqual({ type: "null" });
  });
});

describe("thinking config", () => {
  it("keeps thinking minimal on Gemini 3+ and off on 2.5 Flash", async () => {
    const { thinkingFor } = await import("@/lib/ai/client");
    expect(thinkingFor("gemini-3.5-flash")).toEqual({ thinkingLevel: "MINIMAL" });
    expect(thinkingFor("gemini-2.5-flash")).toEqual({ thinkingBudget: 0 });
    expect(thinkingFor("gemini-2.0-flash")).toBeUndefined();
  });
});

describe("grading effects", () => {
  it("has a plain-language effect for every law", async () => {
    const { GRADE_EFFECTS } = await import("@/lib/ai/prompts");
    const { LAWS, C0 } = await import("@/lib/laws/registry");
    for (const law of [...LAWS, C0]) expect(GRADE_EFFECTS[law.id].length).toBeGreaterThan(20);
  });
});

describe("AI error logging", () => {
  it("logs the error name and status only", async () => {
    const { describeAiError } = await import("@/lib/ai/client");
    const e = Object.assign(new Error("secret prompt text"), { name: "ApiError", status: 429 });
    expect(describeAiError(e)).toBe("ApiError 429");
    expect(describeAiError("x")).toBe("unknown");
  });
});
