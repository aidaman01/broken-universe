/**
 * Tilt the phone to set the ramp angle (Ramp world only). The slider always stays: tilt is an extra
 * way in, offered only on touch devices that have an orientation sensor, and it falls back to the
 * slider when the sensor is missing, silent or not allowed (iOS asks for permission on a tap).
 * Kept free of React so it can be tested in Node.
 */
import { roundToStep } from "@/lib/format";

export type TiltSupport = "none" | "available" | "needs-permission";
export type TiltStatus = "off" | "starting" | "on" | "denied" | "no-sensor";

/** How long to wait for a first reading before deciding there is no sensor. */
export const NO_SENSOR_MS = 1500;
/** Change the angle only when the raw reading moves this far from it, so sensor jitter doesn't flicker. */
export const HYSTERESIS_DEG = 0.75;

type OrientationCtor = { requestPermission?: () => Promise<"granted" | "denied" | "default"> };

/** Whether to offer tilt: needs the sensor API and a touch screen (desktop browsers expose the API but no sensor). */
export function tiltSupport(win: (Window & typeof globalThis) | undefined = typeof window === "undefined" ? undefined : window): TiltSupport {
  if (!win || typeof win.DeviceOrientationEvent === "undefined") return "none";
  const coarse = typeof win.matchMedia === "function" && win.matchMedia("(pointer: coarse)").matches;
  if (!coarse) return "none";
  return typeof (win.DeviceOrientationEvent as unknown as OrientationCtor).requestPermission === "function" ? "needs-permission" : "available";
}

/**
 * How far the phone is tilted from flat, in degrees (0–90), along its side-to-side axis as the user
 * holds it: gamma in portrait, beta in landscape. null when the sensor gave no reading.
 */
export function tiltDegrees(beta: number | null, gamma: number | null, screenAngle: number): number | null {
  const landscape = Math.abs(screenAngle) % 180 === 90;
  const raw = landscape ? beta : gamma;
  if (raw === null || !Number.isFinite(raw)) return null;
  const a = Math.abs(raw) % 360;
  const folded = a > 180 ? 360 - a : a;
  return folded > 90 ? 180 - folded : folded;
}

/** The ramp angle for a tilt reading: clamped to the control's range, whole degrees, with hysteresis. */
export function nextRampAngle(current: number, tilt: number, range: { min: number; max: number; step: number }): number {
  const target = Math.min(range.max, Math.max(range.min, tilt));
  if (Math.abs(target - current) < HYSTERESIS_DEG) return current;
  return roundToStep(target, range.step, range.min, range.max);
}

type OrientationLike = { beta: number | null; gamma: number | null };

export type TiltControllerOptions = {
  target: Pick<EventTarget, "addEventListener" | "removeEventListener">;
  support: TiltSupport;
  requestPermission?: () => Promise<string>;
  screenAngle: () => number;
  onTilt: (degrees: number) => void;
  onStatus: (status: TiltStatus) => void;
  timeoutMs?: number;
};

/** Starts and stops listening to the orientation sensor and reports what happened. */
export function createTiltController(opts: TiltControllerOptions) {
  let listening = false;
  let gotReading = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const handle = (event: Event) => {
    const { beta, gamma } = event as unknown as OrientationLike;
    const degrees = tiltDegrees(beta ?? null, gamma ?? null, opts.screenAngle());
    if (degrees === null) return;
    if (!gotReading) {
      gotReading = true;
      if (timer) clearTimeout(timer);
      opts.onStatus("on");
    }
    opts.onTilt(degrees);
  };

  const stop = (status: TiltStatus = "off") => {
    if (timer) clearTimeout(timer);
    timer = undefined;
    if (listening) opts.target.removeEventListener("deviceorientation", handle);
    listening = false;
    opts.onStatus(status);
  };

  /** Call from a tap: iOS only shows its permission prompt inside a user gesture. */
  const start = async () => {
    if (listening || opts.support === "none") return;
    opts.onStatus("starting");
    if (opts.support === "needs-permission") {
      try {
        const answer = await opts.requestPermission?.();
        if (answer !== "granted") return stop("denied");
      } catch {
        return stop("denied");
      }
    }
    gotReading = false;
    listening = true;
    opts.target.addEventListener("deviceorientation", handle);
    timer = setTimeout(() => {
      if (!gotReading) stop("no-sensor");
    }, opts.timeoutMs ?? NO_SENSOR_MS);
  };

  return { start, stop, isListening: () => listening };
}

/** What to tell the user for each status. Empty when there is nothing to say. */
export const TILT_MESSAGES: Record<TiltStatus, string> = {
  off: "",
  starting: "Starting tilt…",
  on: "Tilt is on. Tilt your phone left or right to set the ramp angle.",
  denied: "Tilt isn't allowed on this phone, so use the slider instead.",
  "no-sensor": "No tilt sensor found, so use the slider instead.",
};
