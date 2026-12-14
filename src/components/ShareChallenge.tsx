"use client";

import { useId, useState } from "react";
import { challengePath, encodeChallenge } from "@/lib/challenge";
import type { WorldId } from "@/lib/sim/types";

/** Copy a link that gives classmates the same hidden law. If copying fails, show the link to copy by hand. */
export function ShareChallenge({ worldId, seed, className = "" }: { worldId: WorldId; seed: number; className?: string }) {
  const id = useId();
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const url = typeof window === "undefined" ? challengePath(worldId, seed) : `${window.location.origin}${challengePath(worldId, seed)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("manual");
    }
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => void copy()}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-accent px-4 text-sm font-semibold text-accent transition hover:bg-accent-soft"
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
          <path
            d="M8 12l4-4M7 9.5l-1.8 1.8a2.6 2.6 0 003.7 3.7L10.5 13M13 10.5l1.8-1.8a2.6 2.6 0 00-3.7-3.7L9.5 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
        Challenge a classmate
      </button>
      <p className="mt-1.5 text-xs text-muted" role="status" aria-live="polite">
        {state === "copied" && `Link copied (code ${encodeChallenge(seed)}). Whoever opens it gets the same hidden law.`}
      </p>
      {state === "manual" && (
        <div className="mt-1">
          <label htmlFor={id} className="text-xs text-muted">
            Copy this link and send it to a classmate:
          </label>
          <input
            id={id}
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-1 w-full min-w-0 rounded-lg border border-border bg-surface px-2 py-1.5 text-sm"
          />
        </div>
      )}
    </div>
  );
}
