import { describe, expect, it } from "vitest";
import { describeClaim } from "@/lib/coach/describe";
import { fallbackParse } from "@/lib/coach/fallbackParser";
import { getWorld } from "@/lib/sim/worlds";

const drop = getWorld("drop-tower");
const pend = getWorld("pendulum");
const ramp = getWorld("ramp");

describe("fallback parser", () => {
  it("reads 'heavier balls fall faster' as mass, fall time, negative", () => {
    expect(fallbackParse("Heavier balls fall faster", drop)).toMatchObject({ variable: "mass", outcome: "fallTime", relation: "negative", testable: true });
  });

  it.each([
    ["Lighter balls fall slower", "mass", "negative"],
    ["Lighter balls take more time", "mass", "negative"],
    ["The higher you drop it, the longer it takes", "height", "positive"],
    ["Taller drops take longer to fall", "height", "positive"],
    ["As height increases, fall time increases", "height", "positive"],
    ["When the mass increases the fall time decreases", "mass", "negative"],
    ["More mass means less time", "mass", "negative"],
  ])("drop tower: %s", (text, variable, relation) => {
    expect(fallbackParse(text, drop)).toMatchObject({ variable, outcome: "fallTime", relation, testable: true });
  });

  it.each([
    ["Steeper ramps are faster", "rampAngle", "negative"],
    ["Heavier blocks slide slower", "mass", "positive"],
    ["The steeper the slope, the less time it takes", "rampAngle", "negative"],
  ])("ramp: %s", (text, variable, relation) => {
    expect(fallbackParse(text, ramp)).toMatchObject({ variable, outcome: "slideTime", relation, testable: true });
  });

  it("ramp: a colour claim compares that colour with the others", () => {
    expect(fallbackParse("Green blocks slide faster", ramp)).toMatchObject({ variable: "colour", outcome: "slideTime", relation: "differs", value: "green" });
  });

  it.each([
    ["Longer pendulums take longer to swing", "length", "positive"],
    ["Shorter pendulums swing faster", "length", "positive"],
    ["Heavier pendulums swing faster", "mass", "negative"],
    ["Bigger swings are faster", "releaseAngle", "negative"],
    ["A larger release angle makes the period longer", "releaseAngle", "positive"],
  ])("pendulum: %s", (text, variable, relation) => {
    expect(fallbackParse(text, pend)).toMatchObject({ variable, outcome: "period", relation, testable: true });
  });

  it("reads 'no effect' claims as none", () => {
    expect(fallbackParse("Mass doesn't matter", drop)).toMatchObject({ variable: "mass", relation: "none", testable: true });
    expect(fallbackParse("Colour has no effect on the fall time", drop)).toMatchObject({ variable: "colour", relation: "none" });
    expect(fallbackParse("Size does not affect anything", drop)).toMatchObject({ variable: "size", relation: "none" });
  });

  it("reads colour and size claims as differs, with the value", () => {
    expect(fallbackParse("Red balls fall faster", drop)).toMatchObject({ variable: "colour", relation: "differs", value: "red" });
    expect(fallbackParse("Bigger balls fall faster", drop)).toMatchObject({ variable: "size", relation: "differs", value: "large" });
  });

  it("returns unclear and not testable when unsure", () => {
    expect(fallbackParse("Gravity is weird here", drop)).toMatchObject({ variable: null, relation: "unclear", testable: false });
    expect(fallbackParse("It's about the mass", drop)).toMatchObject({ variable: "mass", relation: "unclear", testable: false });
    // Length is not a Drop Tower control.
    expect(fallbackParse("Length matters a lot", drop).variable).toBeNull();
  });

  it("describes a parsed claim in plain words", () => {
    expect(describeClaim(fallbackParse("Heavier balls fall faster", drop))).toBe("as mass increases, fall time decreases");
  });
});
