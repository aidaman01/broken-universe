import { describe, expect, it } from "vitest";
import { niceTicks } from "@/lib/ui/ticks";

describe("niceTicks", () => {
  it("makes round axis ticks from zero", () => {
    expect(niceTicks(5)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(niceTicks(50)).toEqual([0, 10, 20, 30, 40, 50]);
    expect(niceTicks(60)).toEqual([0, 20, 40, 60]);
    expect(niceTicks(3)).toEqual([0, 1, 2, 3]);
    expect(niceTicks(2.2, 4)).toEqual([0, 1, 2, 3]);
    expect(niceTicks(0.9, 4)).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });
});
