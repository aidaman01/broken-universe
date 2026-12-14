"use client";

import { useEffect, useRef, useState } from "react";
import type { NumericControlDef } from "@/lib/sim/controls";
import { createTiltController, nextRampAngle, tiltSupport, type TiltStatus, type TiltSupport } from "@/lib/tilt";

type OrientationCtor = { requestPermission?: () => Promise<string> };

/** Tilt-to-set for one numeric control. Inert (support "none") unless enabled and the device can do it. */
export function useTilt(def: NumericControlDef, value: number, onChange: (v: number) => void, enabled: boolean) {
  const [support] = useState<TiltSupport>(() => (enabled ? tiltSupport() : "none"));
  const [status, setStatus] = useState<TiltStatus>("off");
  const latest = useRef({ value, onChange });
  useEffect(() => {
    latest.current = { value, onChange };
  });

  const controller = useRef<ReturnType<typeof createTiltController> | null>(null);
  useEffect(() => {
    if (support === "none") return;
    const c = createTiltController({
      target: window,
      support,
      requestPermission: () => (window.DeviceOrientationEvent as unknown as OrientationCtor).requestPermission?.() ?? Promise.resolve("granted"),
      screenAngle: () => window.screen?.orientation?.angle ?? 0,
      onStatus: setStatus,
      onTilt: (degrees) => {
        const { value: current, onChange: change } = latest.current;
        const next = nextRampAngle(current, degrees, def);
        if (next !== current) change(next);
      },
    });
    controller.current = c;
    return () => {
      if (c.isListening()) c.stop();
      controller.current = null;
    };
  }, [support, def]);

  const on = status === "on" || status === "starting";
  return {
    support,
    status,
    on,
    toggle: () => (on ? controller.current?.stop() : void controller.current?.start()),
    /** Manual input wins: stop tilting when the user moves the slider or types. */
    stopIfOn: () => {
      if (on) controller.current?.stop();
    },
  };
}
