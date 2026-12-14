"use client";

import { useId } from "react";
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { formatControlValue, formatOutput } from "@/lib/format";
import { hashParts } from "@/lib/rng";
import type { Run } from "@/lib/session/types";
import { CONTROLS, OUTPUTS } from "@/lib/sim/controls";
import type { ControlId, OutputId, World } from "@/lib/sim/types";
import { useThemeColors } from "@/lib/ui/theme";
import { niceTicks } from "@/lib/ui/ticks";

type Point = { x: number; y: number; run: Run };

export function ScatterGraph({
  world,
  runs,
  xKey,
  yKey,
  onAxesChange,
}: {
  world: World;
  runs: Run[];
  xKey: ControlId;
  yKey: OutputId;
  onAxesChange: (x: ControlId, y: OutputId) => void;
}) {
  const id = useId();
  const theme = useThemeColors();
  const xDef = CONTROLS[xKey];
  const categorical = xDef.kind === "categorical";
  const options = categorical ? xDef.options : [];

  const points: Point[] = runs
    .filter((r) => r.valid && r.outputs[yKey] !== undefined)
    .map((run) => {
      const raw = run.setup[xKey];
      // Categorical x: place each category at an integer and jitter points so repeats don't overlap.
      const x = categorical
        ? options.indexOf(String(raw)) + ((hashParts("jitter", run.number) % 1000) / 1000 - 0.5) * 0.36
        : Number(raw);
      return { x, y: run.outputs[yKey]!, run };
    });

  const xTicks = categorical ? options.map((_, i) => i) : niceTicks(xDef.max);
  const xDomain: [number, number] = categorical ? [-0.5, options.length - 0.5] : [0, xTicks.at(-1)!];
  const yTicks = niceTicks(Math.max(0, ...points.map((p) => p.y)) * 1.08, 4);
  const xLabel = categorical ? xDef.label : `${xDef.label} (${xDef.unit})`;
  const yLabel = `${OUTPUTS[yKey].label} (${OUTPUTS[yKey].unit})`;

  return (
    <div>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor={`${id}-y`} className="block text-xs font-medium text-muted">
            Y axis
          </label>
          <select
            id={`${id}-y`}
            value={yKey}
            onChange={(e) => onAxesChange(xKey, e.target.value as OutputId)}
            className="mt-1 rounded-lg border border-border bg-surface px-2 py-1.5 text-sm"
          >
            {world.outputs.map((o) => (
              <option key={o} value={o}>
                {OUTPUTS[o].label}
              </option>
            ))}
          </select>
        </div>
        <span className="pb-2 text-sm text-muted">against</span>
        <div>
          <label htmlFor={`${id}-x`} className="block text-xs font-medium text-muted">
            X axis
          </label>
          <select
            id={`${id}-x`}
            value={xKey}
            onChange={(e) => onAxesChange(e.target.value as ControlId, yKey)}
            className="mt-1 rounded-lg border border-border bg-surface px-2 py-1.5 text-sm"
          >
            {world.controls.map((c) => (
              <option key={c} value={c}>
                {CONTROLS[c].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <figure className="mt-4" aria-label={`Scatter graph of ${yLabel} against ${xLabel}, ${points.length} points`}>
        {points.length === 0 ? (
          <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted">
            Run an experiment to see points here.
          </div>
        ) : (
          <div className="h-64" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 12, bottom: 24, left: 4 }}>
                <CartesianGrid stroke={theme.border} strokeDasharray="3 4" />
                <XAxis
                  type="number"
                  dataKey="x"
                  domain={xDomain}
                  ticks={xTicks}
                  tickFormatter={(v: number) => (categorical ? capital(options[Math.round(v)] ?? "") : String(v))}
                  tick={{ fill: theme.muted, fontSize: 12 }}
                  stroke={theme.border}
                  label={{ value: xLabel, position: "insideBottom", offset: -14, fill: theme.muted, fontSize: 12 }}
                  allowDecimals
                />
                <YAxis
                  type="number"
                  dataKey="y"
                  domain={[0, yTicks.at(-1)!]}
                  ticks={yTicks}
                  tick={{ fill: theme.muted, fontSize: 12 }}
                  stroke={theme.border}
                  width={44}
                  label={{ value: yLabel, angle: -90, position: "insideLeft", offset: 10, fill: theme.muted, fontSize: 12, style: { textAnchor: "middle" } }}
                />
                <Tooltip
                  cursor={{ stroke: theme.border }}
                  content={({ payload }) => {
                    const p = payload?.[0]?.payload as Point | undefined;
                    if (!p) return null;
                    return (
                      <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow">
                        <div className="font-semibold">Run #{p.run.number}</div>
                        <div>
                          {xDef.label}: {formatControlValue(xKey, p.run.setup[xKey])}
                        </div>
                        <div>
                          {OUTPUTS[yKey].label}: {formatOutput(yKey, p.y)}
                        </div>
                      </div>
                    );
                  }}
                />
                <Scatter
                  data={points}
                  fill={theme.accent}
                  shape={(props: { cx?: number; cy?: number; payload?: Point }) => (
                    <circle
                      cx={props.cx}
                      cy={props.cy}
                      r={5.5}
                      fill={props.payload?.run.example ? theme.surface : theme.accent}
                      stroke={theme.accent}
                      strokeWidth={2}
                      fillOpacity={0.85}
                    />
                  )}
                  isAnimationActive={false}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
        {points.length > 0 && (
          <figcaption className="mt-1 text-xs text-muted">
            {points.length} {points.length === 1 ? "point" : "points"}.{points.some((p) => p.run.example) ? " Hollow points are example runs." : ""}
          </figcaption>
        )}
      </figure>
    </div>
  );
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
