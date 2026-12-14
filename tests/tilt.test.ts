import { afterEach, describe, expect, it, vi } from "vitest";
import { CONTROLS } from "@/lib/sim/controls";
import { NO_SENSOR_MS, TILT_MESSAGES, createTiltController, nextRampAngle, tiltDegrees, tiltSupport, type TiltStatus } from "@/lib/tilt";

const RAMP = CONTROLS.rampAngle;

/** A stand-in for window: an orientation-capable touch browser, optionally with the iOS permission prompt. */
function fakeWindow(opts: { sensor: boolean; coarse: boolean; permission?: () => Promise<string> }) {
  const ctor = opts.sensor ? Object.assign(function DeviceOrientationEvent() {}, opts.permission ? { requestPermission: opts.permission } : {}) : undefined;
  return { DeviceOrientationEvent: ctor, matchMedia: () => ({ matches: opts.coarse }) } as unknown as Window & typeof globalThis;
}

function orientation(beta: number | null, gamma: number | null): Event {
  return Object.assign(new Event("deviceorientation"), { beta, gamma });
}

function setup(support: "available" | "needs-permission", requestPermission?: () => Promise<string>) {
  const target = new EventTarget();
  const statuses: TiltStatus[] = [];
  const angles: number[] = [];
  const c = createTiltController({
    target,
    support,
    requestPermission,
    screenAngle: () => 0,
    onStatus: (s) => statuses.push(s),
    onTilt: (d) => angles.push(d),
  });
  return { target, statuses, angles, c };
}

afterEach(() => vi.useRealTimers());

describe("tilt support", () => {
  it("is offered only on touch screens that have the orientation API", () => {
    expect(tiltSupport(undefined)).toBe("none");
    expect(tiltSupport(fakeWindow({ sensor: false, coarse: true }))).toBe("none");
    expect(tiltSupport(fakeWindow({ sensor: true, coarse: false }))).toBe("none"); // desktop: API but no sensor
    expect(tiltSupport(fakeWindow({ sensor: true, coarse: true }))).toBe("available");
    expect(tiltSupport(fakeWindow({ sensor: true, coarse: true, permission: async () => "granted" }))).toBe("needs-permission");
  });
});

describe("tilt reading", () => {
  it("uses gamma in portrait and beta in landscape, as 0–90° from flat", () => {
    expect(tiltDegrees(10, 30, 0)).toBe(30);
    expect(tiltDegrees(10, -30, 0)).toBe(30);
    expect(tiltDegrees(40, 5, 90)).toBe(40);
    expect(tiltDegrees(-40, 5, 270)).toBe(40);
    expect(tiltDegrees(150, 5, 90)).toBe(30); // past vertical folds back
    expect(tiltDegrees(null, null, 0)).toBeNull();
    expect(tiltDegrees(10, null, 0)).toBeNull();
  });

  it("clamps to 5–60°, rounds to whole degrees and ignores jitter", () => {
    expect(nextRampAngle(30, 2, RAMP)).toBe(5);
    expect(nextRampAngle(30, 85, RAMP)).toBe(60);
    expect(nextRampAngle(30, 42.4, RAMP)).toBe(42);
    expect(nextRampAngle(30, 30.6, RAMP)).toBe(30); // within the hysteresis band
    expect(nextRampAngle(30, 29.4, RAMP)).toBe(30);
    expect(nextRampAngle(30, 31.2, RAMP)).toBe(31);
  });
});

describe("tilt controller", () => {
  it("turns on at the first reading and reports angles", async () => {
    const { target, statuses, angles, c } = setup("available");
    await c.start();
    expect(statuses).toEqual(["starting"]);
    target.dispatchEvent(orientation(0, null)); // empty readings are ignored
    target.dispatchEvent(orientation(0, 25));
    target.dispatchEvent(orientation(0, -40));
    expect(statuses).toEqual(["starting", "on"]);
    expect(angles).toEqual([25, 40]);
    c.stop();
    target.dispatchEvent(orientation(0, 10));
    expect(angles).toEqual([25, 40]);
    expect(statuses.at(-1)).toBe("off");
    expect(c.isListening()).toBe(false);
  });

  it("falls back to the slider when no reading arrives", async () => {
    vi.useFakeTimers();
    const { target, statuses, angles, c } = setup("available");
    await c.start();
    vi.advanceTimersByTime(NO_SENSOR_MS + 10);
    expect(statuses.at(-1)).toBe("no-sensor");
    expect(c.isListening()).toBe(false);
    target.dispatchEvent(orientation(0, 20));
    expect(angles).toEqual([]);
  });

  it("asks for permission on iOS and falls back when refused", async () => {
    const refused = setup("needs-permission", async () => "denied");
    await refused.c.start();
    expect(refused.statuses).toEqual(["starting", "denied"]);
    expect(refused.c.isListening()).toBe(false);

    const failing = setup("needs-permission", () => Promise.reject(new Error("not a user gesture")));
    await failing.c.start();
    expect(failing.statuses.at(-1)).toBe("denied");

    const ask = vi.fn(async () => "granted");
    const granted = setup("needs-permission", ask);
    await granted.c.start();
    expect(ask).toHaveBeenCalledOnce();
    granted.target.dispatchEvent(orientation(0, 33));
    expect(granted.angles).toEqual([33]);
    granted.c.stop();
  });

  it("tells the user what to do when tilt is unavailable", () => {
    expect(TILT_MESSAGES.denied).toMatch(/slider/);
    expect(TILT_MESSAGES["no-sensor"]).toMatch(/slider/);
    expect(TILT_MESSAGES.off).toBe("");
  });
});
