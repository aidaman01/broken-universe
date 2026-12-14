"use client";

import { useSyncExternalStore } from "react";
import type { Colour } from "@/lib/sim/types";

export type ThemeColors = {
  dark: boolean;
  bg: string;
  surface: string;
  surface2: string;
  ink: string;
  muted: string;
  border: string;
  accent: string;
  accentSoft: string;
};

/** Ball and block colours. Both palettes stay distinguishable and pass 3:1 against their background. */
export const OBJECT_COLOURS: Record<"light" | "dark", Record<Colour, string>> = {
  light: { red: "#d32f2f", blue: "#1d5fd6", green: "#15803d" },
  dark: { red: "#f87171", blue: "#60a5fa", green: "#4ade80" },
};

const query = "(prefers-color-scheme: dark)";

function subscribe(cb: () => void) {
  const mql = window.matchMedia(query);
  mql.addEventListener("change", cb);
  return () => mql.removeEventListener("change", cb);
}

let cache: { dark: boolean; value: ThemeColors } | null = null;

function read(): ThemeColors {
  const dark = window.matchMedia(query).matches;
  if (cache && cache.dark === dark) return cache.value;
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  const value: ThemeColors = {
    dark,
    bg: v("--bg"),
    surface: v("--surface"),
    surface2: v("--surface-2"),
    ink: v("--ink"),
    muted: v("--muted"),
    border: v("--border"),
    accent: v("--accent"),
    accentSoft: v("--accent-soft"),
  };
  cache = { dark, value };
  return value;
}

const SERVER: ThemeColors = {
  dark: false,
  bg: "#f8f8fc",
  surface: "#ffffff",
  surface2: "#f1f1f8",
  ink: "#14152b",
  muted: "#50536e",
  border: "#e2e2ee",
  accent: "#3730a3",
  accentSoft: "#eceafd",
};

/** Resolved theme colours for canvas and SVG charts, updated when the colour scheme changes. */
export function useThemeColors(): ThemeColors {
  return useSyncExternalStore(subscribe, read, () => SERVER);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
      mql.addEventListener("change", cb);
      return () => mql.removeEventListener("change", cb);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}
