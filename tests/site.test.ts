import { describe, expect, it } from "vitest";
import { HOW_IT_WORKS, SITE, WORLD_CARDS, isWorldId } from "@/lib/site";

describe("site copy", () => {
  it("uses the pitch line from the brief", () => {
    expect(SITE.pitch).toBe(
      "Other apps build a world from what you believe. Broken Universe hides what you don't know, so the only way to win is to think like a scientist.",
    );
  });

  it("lists the three worlds and a 3-step how-it-works", () => {
    expect(WORLD_CARDS.map((w) => w.id)).toEqual(["drop-tower", "pendulum", "ramp"]);
    expect(HOW_IT_WORKS.map((s) => s.title)).toEqual(["Experiment", "Get coached", "Prove it"]);
  });

  it("recognises world ids", () => {
    expect(isWorldId("drop-tower")).toBe(true);
    expect(isWorldId("ramp")).toBe(true);
    expect(isWorldId("moon")).toBe(false);
  });
});
