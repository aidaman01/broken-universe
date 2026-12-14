"use client";

import { useId, useState } from "react";
import { roundToStep, stepDecimals } from "@/lib/format";
import { CONTROLS, type CategoricalControlDef, type NumericControlDef } from "@/lib/sim/controls";
import type { ControlId, Setup, World } from "@/lib/sim/types";
import { TILT_MESSAGES } from "@/lib/tilt";
import { OBJECT_COLOURS, useThemeColors } from "@/lib/ui/theme";
import { useTilt } from "./useTilt";

type Props = {
  world: World;
  setup: Setup;
  onChange: (setup: Setup) => void;
  onRun: () => void;
  disabled?: boolean;
  disabledReason?: string;
};

export function ControlsPanel({ world, setup, onChange, onRun, disabled, disabledReason }: Props) {
  const set = (id: ControlId, value: number | string) => onChange({ ...setup, [id]: value } as Setup);
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!disabled) onRun();
      }}
    >
      {world.controls.map((id) => {
        const def = CONTROLS[id];
        return def.kind === "numeric" ? (
          <NumericControl key={id} def={def} value={setup[def.id]} onChange={(v) => set(id, v)} disabled={disabled} />
        ) : (
          <CategoricalControl key={id} def={def} value={String(setup[def.id])} onChange={(v) => set(id, v)} disabled={disabled} />
        );
      })}
      <button
        type="submit"
        disabled={disabled}
        className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-accent px-6 text-lg font-semibold text-accent-ink shadow-sm transition hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-50"
      >
        <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true">
          <path d="M6 4.5v11l9-5.5z" fill="currentColor" />
        </svg>
        Run experiment
      </button>
      {disabled && disabledReason && <p className="text-center text-sm text-muted">{disabledReason}</p>}
    </form>
  );
}

function NumericControl({ def, value, onChange, disabled }: { def: NumericControlDef; value: number; onChange: (v: number) => void; disabled?: boolean }) {
  const id = useId();
  const decimals = stepDecimals(def.step);
  // Text being typed; committed (clamped and rounded) on blur or Enter.
  const [draft, setDraft] = useState<string | null>(null);
  // Only the ramp angle can be set by tilting the phone.
  const tilt = useTilt(def, value, onChange, def.id === "rampAngle");
  const commit = () => {
    if (draft === null) return;
    tilt.stopIfOn();
    const n = Number(draft);
    if (draft.trim() !== "" && Number.isFinite(n)) onChange(roundToStep(n, def.step, def.min, def.max));
    setDraft(null);
  };
  const unit = def.unit === "°" ? "degrees" : def.unit;
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={`${id}-num`} className="text-sm font-medium">
          {def.label}
        </label>
        <div className="flex items-center gap-1.5">
          <input
            id={`${id}-num`}
            type="number"
            inputMode="decimal"
            min={def.min}
            max={def.max}
            step={def.step}
            value={draft ?? value.toFixed(decimals)}
            disabled={disabled}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
            }}
            className="w-20 rounded-lg border border-border bg-surface px-2 py-1.5 text-right text-sm tabular-nums disabled:opacity-60"
          />
          <span className="w-6 text-sm text-muted" aria-hidden="true">
            {def.unit}
          </span>
        </div>
      </div>
      <input
        type="range"
        aria-label={`${def.label} slider`}
        aria-valuetext={`${value.toFixed(decimals)} ${unit}`}
        min={def.min}
        max={def.max}
        step={def.step}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          setDraft(null);
          tilt.stopIfOn();
          onChange(roundToStep(Number(e.target.value), def.step, def.min, def.max));
        }}
        className="mt-2 w-full accent-[var(--accent)]"
      />
      <div className="flex justify-between text-xs text-muted" aria-hidden="true">
        <span>
          {def.min} {def.unit}
        </span>
        <span>
          {def.max} {def.unit}
        </span>
      </div>
      {tilt.support !== "none" && (
        <div className="mt-3">
          <button
            type="button"
            aria-pressed={tilt.on}
            disabled={disabled}
            onClick={tilt.toggle}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium transition hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent disabled:opacity-60"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              <rect x="6" y="2.5" width="8" height="15" rx="1.8" fill="none" stroke="currentColor" strokeWidth="1.6" transform="rotate(-18 10 10)" />
            </svg>
            {tilt.on ? "Stop tilt" : "Tilt your phone to set"}
          </button>
          <p className="mt-1.5 text-xs text-muted" role="status" aria-live="polite">
            {TILT_MESSAGES[tilt.status]}
          </p>
        </div>
      )}
    </div>
  );
}

function CategoricalControl({ def, value, onChange, disabled }: { def: CategoricalControlDef; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const name = useId();
  const theme = useThemeColors();
  const palette = OBJECT_COLOURS[theme.dark ? "dark" : "light"] as Record<string, string>;
  return (
    <fieldset disabled={disabled}>
      <legend className="text-sm font-medium">{def.label}</legend>
      <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: `repeat(${def.options.length}, minmax(0, 1fr))` }}>
        {def.options.map((option) => (
          <label key={option} className="relative">
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="peer sr-only"
            />
            <span className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium capitalize transition peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent peer-disabled:cursor-not-allowed peer-disabled:opacity-60">
              {def.id === "colour" && (
                <span className="h-3.5 w-3.5 rounded-full" style={{ background: palette[option] }} aria-hidden="true" />
              )}
              {def.id === "size" && (
                <span
                  className="rounded-full bg-current opacity-60"
                  style={{ width: option === "large" ? 14 : 8, height: option === "large" ? 14 : 8 }}
                  aria-hidden="true"
                />
              )}
              {option}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
