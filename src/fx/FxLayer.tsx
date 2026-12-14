"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { FX_CONFIG } from "./config";
import { StyleJar, runAll, type Cleanup } from "./dom";
import { startHomeFx } from "./home";
import { startLabFx } from "./lab";
import { startMiniLogo } from "./logo";
import { startTeacherFx } from "./teacher";
import "./fx.css";

const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(cb: () => void) {
  const mql = window.matchMedia(REDUCED);
  mql.addEventListener("change", cb);
  return () => mql.removeEventListener("change", cb);
}

/**
 * `?fx=off` (or `?fx=on`) in any URL switches the effects for the rest of this browser tab.
 * Handy for recording a before/after or checking that a bug isn't caused by the effects.
 */
function allowedInThisTab(): boolean {
  try {
    const param = new URLSearchParams(window.location.search).get("fx");
    if (param === "off" || param === "on") sessionStorage.setItem("fx", param);
    return sessionStorage.getItem("fx") !== "off";
  } catch {
    return true;
  }
}

/** Starts effects, but never lets one break the page: on an error it just leaves that effect out. */
function safely(start: () => Cleanup): Cleanup {
  try {
    return start();
  } catch (err) {
    console.warn("[fx] effect skipped:", err);
    return () => {};
  }
}

/**
 * Mounts the visual effects for the current page. Renders nothing itself; every effect adds its
 * own elements next to the page and removes them (and any style it changed) when the page changes.
 */
export function FxLayer() {
  const pathname = usePathname();
  // On the server, and for anyone who asks for less motion, nothing runs.
  const reduced = useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => true);

  // Site-wide: the header logo (kept across page changes so its animation doesn't restart).
  useEffect(() => {
    if (!FX_CONFIG.enabled || reduced || !allowedInThisTab() || !FX_CONFIG.site.logo) return;
    const jar = new StyleJar();
    const stop = safely(() => startMiniLogo(jar));
    return () => {
      stop();
      jar.resetAll();
    };
  }, [reduced]);

  // Per page.
  useEffect(() => {
    if (!FX_CONFIG.enabled || reduced || !allowedInThisTab()) return;
    const stops: Cleanup[] = [];
    if (pathname === "/") stops.push(safely(startHomeFx));
    else if (pathname.startsWith("/lab/")) stops.push(safely(startLabFx));
    else if (pathname === "/teacher") stops.push(safely(startTeacherFx));
    return () => runAll(stops);
  }, [pathname, reduced]);

  return null;
}
