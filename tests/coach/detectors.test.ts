import { describe, expect, it } from "vitest";
import {
  DETECTOR_ORDER,
  detectClaimContradicted,
  detectFewValues,
  detectMultiChange,
  detectNarrowRange,
  detectNoClaim,
  detectNoRepeat,
  detectUntested,
  runDetectors,
} from "@/lib/coach/detectors";
import { selectNudge } from "@/lib/coach/select";
import type { Detection, Nudge } from "@/lib/session/types";
import { getWorld } from "@/lib/sim/worlds";
import { hyp, run } from "./fixtures";

const world = getWorld("drop-tower");

describe("MULTI_CHANGE", () => {
  it("fires when 2+ controls change and the result moves more than 5%", () => {
    const runs = [run(1, {}, 1.43), run(2, { mass: 3, height: 25 }, 2.4)];
    expect(detectMultiChange({ world, runs, hypothesis: null })).toEqual({ id: "MULTI_CHANGE", runs: [1, 2], controls: ["mass", "height"] });
  });
  it("does not fire for a one-control change or a result that barely moves", () => {
    expect(detectMultiChange({ world, runs: [run(1, {}, 1.43), run(2, { height: 25 }, 2.4)], hypothesis: null })).toBeNull();
    expect(detectMultiChange({ world, runs: [run(1, {}, 1.43), run(2, { mass: 3, colour: "blue" }, 1.45)], hypothesis: null })).toBeNull();
  });
  it("ignores numeric differences of 1% or less", () => {
    expect(detectMultiChange({ world, runs: [run(1, { mass: 1 }, 1.43), run(2, { mass: 1.005, height: 30 }, 2.4)], hypothesis: null })).toBeNull();
  });
});

describe("CLAIM_CONTRADICTED", () => {
  const heavierFaster = hyp({ variable: "mass", relation: "negative" });
  it("fires when runs differing only in the claimed variable show under 3% difference", () => {
    const runs = [run(1, { mass: 1 }, 1.43), run(2, { mass: 5 }, 1.44), run(3, { mass: 1, colour: "blue" }, 1.42)];
    expect(detectClaimContradicted({ world, runs, hypothesis: heavierFaster })).toEqual({ id: "CLAIM_CONTRADICTED", runs: [1, 2], controls: ["mass"] });
  });
  it("fires when the result moves the opposite way by more than 5%", () => {
    const runs = [run(1, { mass: 1 }, 1.43), run(2, { mass: 5 }, 1.7)];
    expect(detectClaimContradicted({ world, runs, hypothesis: heavierFaster })?.runs).toEqual([1, 2]);
  });
  it("does not fire when the data agree, or when other controls also changed", () => {
    expect(detectClaimContradicted({ world, runs: [run(1, { mass: 1 }, 1.43), run(2, { mass: 5 }, 1.0)], hypothesis: heavierFaster })).toBeNull();
    expect(detectClaimContradicted({ world, runs: [run(1, { mass: 1 }, 1.43), run(2, { mass: 5, height: 20 }, 1.44)], hypothesis: heavierFaster })).toBeNull();
  });
  it("handles 'none' (contradicted by a difference over 8%) and 'differs' (under 3%)", () => {
    const none = hyp({ variable: "colour", relation: "none" });
    expect(detectClaimContradicted({ world, runs: [run(1, {}, 1.43), run(2, { colour: "green" }, 1.0)], hypothesis: none })?.runs).toEqual([1, 2]);
    expect(detectClaimContradicted({ world, runs: [run(1, {}, 1.43), run(2, { colour: "green" }, 1.45)], hypothesis: none })).toBeNull();
    const differs = hyp({ variable: "colour", relation: "differs", value: "red" });
    expect(detectClaimContradicted({ world, runs: [run(1, {}, 1.43), run(2, { colour: "green" }, 1.44)], hypothesis: differs })?.runs).toEqual([1, 2]);
    // A pair that doesn't involve the named colour doesn't count.
    expect(
      detectClaimContradicted({ world, runs: [run(1, { colour: "blue" }, 1.43), run(2, { colour: "green" }, 1.44)], hypothesis: differs }),
    ).toBeNull();
  });
  it("ignores unclear claims", () => {
    expect(detectClaimContradicted({ world, runs: [run(1, {}, 1.4), run(2, { mass: 5 }, 1.4)], hypothesis: hyp({ variable: "mass", relation: "unclear" }) })).toBeNull();
  });
});

describe("FEW_VALUES", () => {
  it("fires when the claimed variable has fewer than 3 values", () => {
    const runs = [run(1, { mass: 1 }, 1.4), run(2, { mass: 2 }, 1.4)];
    expect(detectFewValues({ world, runs, hypothesis: hyp({ variable: "mass", relation: "negative" }) })).toMatchObject({ id: "FEW_VALUES", controls: ["mass"], valueCount: 2 });
  });
  it("needs only 2 values for size (2 categories) and does not fire without a claim", () => {
    const runs = [run(1, {}, 1.4), run(2, { size: "large" }, 1.4)];
    expect(detectFewValues({ world, runs, hypothesis: hyp({ variable: "size", relation: "differs" }) })).toBeNull();
    expect(detectFewValues({ world, runs, hypothesis: null })).toBeNull();
  });
});

describe("NO_REPEAT", () => {
  const six = [1, 2, 3, 4, 5, 6].map((n) => run(n, { height: n * 5 }, 1 + n / 10));
  it("fires with 6+ runs and no repeated setup", () => {
    expect(detectNoRepeat({ world, runs: six, hypothesis: null })?.id).toBe("NO_REPEAT");
  });
  it("does not fire once any setup is repeated, or before 6 runs", () => {
    expect(detectNoRepeat({ world, runs: [...six.slice(0, 5), run(6, { height: 5 }, 1.1)], hypothesis: null })).toBeNull();
    expect(detectNoRepeat({ world, runs: six.slice(0, 5), hypothesis: null })).toBeNull();
  });
});

describe("NARROW_RANGE", () => {
  it("fires when 3+ values of a numeric control span under 30% of its range", () => {
    const runs = [run(1, { height: 5 }, 1), run(2, { height: 8 }, 1.2), run(3, { height: 10 }, 1.4)];
    expect(detectNarrowRange({ world, runs, hypothesis: null })).toEqual({ id: "NARROW_RANGE", runs: [], controls: ["height"] });
  });
  it("does not fire for a wide spread or only 2 values", () => {
    expect(detectNarrowRange({ world, runs: [run(1, { height: 5 }, 1), run(2, { height: 30 }, 2), run(3, { height: 50 }, 3)], hypothesis: null })).toBeNull();
    expect(detectNarrowRange({ world, runs: [run(1, { height: 5 }, 1), run(2, { height: 8 }, 1.2)], hypothesis: null })).toBeNull();
  });
});

describe("UNTESTED", () => {
  const eight = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => run(n, { height: n * 5, mass: n % 2 ? 1 : 2, colour: n % 2 ? "red" : "blue" }, 1));
  it("fires after 8 runs when a control never changed", () => {
    expect(detectUntested({ world, runs: eight, hypothesis: null })).toEqual({ id: "UNTESTED", runs: [], controls: ["size"] });
  });
  it("does not fire when every control has changed", () => {
    const all = [...eight.slice(0, 7), run(8, { size: "large" }, 1)];
    expect(detectUntested({ world, runs: all, hypothesis: null })).toBeNull();
  });
});

describe("NO_CLAIM", () => {
  const fifteen = Array.from({ length: 15 }, (_, i) => run(i + 1, { height: i + 1 }, 1));
  it("fires after 15 runs without a claim", () => {
    expect(detectNoClaim({ world, runs: fifteen, hypothesis: null })?.id).toBe("NO_CLAIM");
  });
  it("does not fire with a claim or before 15 runs", () => {
    expect(detectNoClaim({ world, runs: fifteen, hypothesis: hyp({}) })).toBeNull();
    expect(detectNoClaim({ world, runs: fifteen.slice(0, 14), hypothesis: null })).toBeNull();
  });
});

describe("selection order and speaking rules", () => {
  it("lists detectors in the specified order", () => {
    expect(DETECTOR_ORDER).toEqual(["CLAIM_CONTRADICTED", "MULTI_CHANGE", "FEW_VALUES", "NO_REPEAT", "NARROW_RANGE", "UNTESTED", "NO_CLAIM"]);
  });

  it("returns detections in that order, so the first match wins", () => {
    // Runs 1→2 change mass and height (MULTI_CHANGE); runs 1 & 3 differ only in mass with equal times (CLAIM_CONTRADICTED).
    const runs = [run(1, { mass: 1 }, 1.43), run(2, { mass: 5 }, 1.43), run(3, { mass: 3, height: 30 }, 2.6)];
    const found = runDetectors({ world, runs, hypothesis: hyp({ variable: "mass", relation: "negative" }) });
    expect(found.map((d) => d.id)).toEqual(["CLAIM_CONTRADICTED", "MULTI_CHANGE"]);
    expect(selectNudge({ detections: found, runCount: 3, history: [], mode: "normal", trigger: "run" })?.id).toBe("CLAIM_CONTRADICTED");
  });

  const d = (id: Detection["id"]): Detection => ({ id, runs: [], controls: [] });
  const shown = (id: Detection["id"], atRun: number): Nudge => ({ ...d(id), atRun, seq: atRun, text: "?", source: "template", trigger: "run" });

  it("allows at most one nudge per 3 runs", () => {
    const history = [shown("NO_REPEAT", 6)];
    expect(selectNudge({ detections: [d("MULTI_CHANGE")], runCount: 7, history, mode: "normal", trigger: "run" })).toBeNull();
    expect(selectNudge({ detections: [d("MULTI_CHANGE")], runCount: 8, history, mode: "normal", trigger: "run" })).toBeNull();
    expect(selectNudge({ detections: [d("MULTI_CHANGE")], runCount: 9, history, mode: "normal", trigger: "run" })?.id).toBe("MULTI_CHANGE");
  });

  it("does not repeat a detector within 6 runs, and falls through to the next one", () => {
    const history = [shown("MULTI_CHANGE", 4)];
    expect(selectNudge({ detections: [d("MULTI_CHANGE")], runCount: 9, history, mode: "normal", trigger: "run" })).toBeNull();
    expect(selectNudge({ detections: [d("MULTI_CHANGE"), d("UNTESTED")], runCount: 9, history, mode: "normal", trigger: "run" })?.id).toBe("UNTESTED");
    expect(selectNudge({ detections: [d("MULTI_CHANGE")], runCount: 10, history, mode: "normal", trigger: "run" })?.id).toBe("MULTI_CHANGE");
  });

  it("raises a contradicted claim as soon as it is submitted", () => {
    const history = [shown("MULTI_CHANGE", 5)];
    expect(selectNudge({ detections: [d("CLAIM_CONTRADICTED")], runCount: 5, history, mode: "normal", trigger: "hypothesis" })?.id).toBe("CLAIM_CONTRADICTED");
    expect(selectNudge({ detections: [d("CLAIM_CONTRADICTED")], runCount: 5, history, mode: "normal", trigger: "run" })).toBeNull();
  });

  it("judge mode bypasses the cooldown", () => {
    const history = [shown("MULTI_CHANGE", 5)];
    expect(selectNudge({ detections: [d("MULTI_CHANGE")], runCount: 6, history, mode: "judge", trigger: "run" })?.id).toBe("MULTI_CHANGE");
  });
});
