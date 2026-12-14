"use client";

import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { SkillAverage } from "@/lib/teacher";
import { useThemeColors } from "@/lib/ui/theme";

const pct = (v: number) => `${Math.round(v * 100)}%`;

/** One series: class average per skill. Horizontal bars, accent colour, values labelled at the bar ends. */
export function SkillBarChart({ data }: { data: SkillAverage[] }) {
  const theme = useThemeColors();
  return (
    <div className="h-64 w-full" role="img" aria-label={`Class average per skill: ${data.map((d) => `${d.label} ${pct(d.average)}`).join(", ")}.`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 48, bottom: 4, left: 8 }} barCategoryGap={14}>
          <CartesianGrid horizontal={false} stroke={theme.border} strokeDasharray="2 4" />
          <XAxis
            type="number"
            domain={[0, 1]}
            ticks={[0, 0.25, 0.5, 0.75, 1]}
            tickFormatter={pct}
            stroke={theme.muted}
            tick={{ fill: theme.muted, fontSize: 12 }}
            tickLine={false}
            axisLine={{ stroke: theme.border }}
          />
          <YAxis type="category" dataKey="label" width={130} tick={{ fill: theme.ink, fontSize: 13 }} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ fill: theme.surface2 }}
            formatter={(value) => [pct(Number(value)), "Class average"]}
            contentStyle={{ background: theme.surface, border: `1px solid ${theme.border}`, borderRadius: 8, color: theme.ink, fontSize: 13 }}
            labelStyle={{ color: theme.ink, fontWeight: 600 }}
          />
          <Bar dataKey="average" fill={theme.accent} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            <LabelList dataKey="average" position="right" formatter={(v: unknown) => pct(Number(v))} fill={theme.ink} fontSize={13} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
