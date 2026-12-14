import { describe, expect, it } from "vitest";
import { checkNudge } from "@/lib/coach/safety";
import { TEMPLATES, templateNudge } from "@/lib/coach/templates";
import type { DetectorId } from "@/lib/session/types";
import { getWorld } from "@/lib/sim/worlds";

const runs = new Set([1, 2, 3, 4, 5, 6, 7, 8]);

describe("safety filter", () => {
  it("accepts a short question citing real runs", () => {
    expect(checkNudge("Runs 1 and 2 differ only in mass. Does that fit your claim?", runs)).toEqual({
      ok: true,
      text: "Runs 1 and 2 differ only in mass. Does that fit your claim?",
    });
  });

  it("strips wrapping quotes", () => {
    expect(checkNudge('"What would you keep the same next time?"', runs).ok).toBe(true);
  });

  it.each([
    ["not a question", "Change one thing at a time."],
    ["too long", `${"word ".repeat(31).trim()}?`],
    ["states the law", "The law is that heavier balls fall faster, isn't it?"],
    ["says the answer", "The answer is in the height, right?"],
    ["says the rule", "Do you think the rule is about colour?"],
    ["mentions the hidden law", "What could the hidden law be?"],
    ["mentions a secret", "Is the secret in the mass?"],
    ["says depends on", "Could it be that the time depends on height?"],
    ["says is caused by", "Is the change caused by the colour?"],
    ["proportional", "Is the period proportional to length?"],
    ["says no effect", "Since mass has no effect, what else could matter?"],
    ["cites a run that does not exist", "What happened in run 12?"],
    ["uses a value", "What happens above 30 metres?"],
    ["uses a decimal", "Why did run 2 take 1.5 seconds?"],
    ["has an emoji", "What would you change next? 🙂"],
    ["has two lines", "First?\nSecond?"],
  ])("rejects a nudge that %s", (_why, text) => {
    expect(checkNudge(text, runs).ok).toBe(false);
  });
});

describe("templates", () => {
  const world = getWorld("drop-tower");
  const ids = Object.keys(TEMPLATES) as DetectorId[];

  it("have 2 or 3 questions per detector", () => {
    for (const id of ids) {
      expect(TEMPLATES[id].length).toBeGreaterThanOrEqual(2);
      expect(TEMPLATES[id].length).toBeLessThanOrEqual(3);
    }
  });

  it("all pass the safety filter once filled in", () => {
    for (const id of ids) {
      for (let runCount = 0; runCount < 6; runCount++) {
        const text = templateNudge({ id, runs: [3, 4], controls: ["mass", "height"], valueCount: 2 }, world, runCount);
        const result = checkNudge(text, new Set([3, 4]));
        expect(result, `${id}: ${text}`).toMatchObject({ ok: true });
        expect(text).not.toMatch(/undefined|\{|\}/);
      }
    }
  });

  it("fills in run numbers and control names", () => {
    const text = templateNudge({ id: "CLAIM_CONTRADICTED", runs: [1, 2], controls: ["mass"] }, world, 0);
    expect(text).toBe("Runs 1 and 2 differ only in mass. Does what you saw there fit your claim?");
  });
});
