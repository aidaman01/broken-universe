import { formatControlValue, formatOutput } from "@/lib/format";
import type { Run } from "@/lib/session/types";
import { CONTROLS, OUTPUTS } from "@/lib/sim/controls";
import type { World } from "@/lib/sim/types";

export function LogTable({ world, runs, highlight }: { world: World; runs: Run[]; highlight?: number[] }) {
  if (runs.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">No runs yet. Your results will appear here.</p>;
  }
  const rows = [...runs].reverse();
  return (
    <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0" tabIndex={0} role="region" aria-label="Run log, scrolls sideways on small screens">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Run log, newest first</caption>
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
            <th scope="col" className="py-2 pr-3 font-medium">
              Run
            </th>
            {world.controls.map((id) => (
              <th key={id} scope="col" className="py-2 pr-3 font-medium">
                {CONTROLS[id].label}
              </th>
            ))}
            {world.outputs.map((id) => (
              <th key={id} scope="col" className="py-2 pr-3 text-right font-medium">
                {OUTPUTS[id].label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((run) => (
            <tr
              key={run.number}
              className={`border-b border-border/60 last:border-0 ${highlight?.includes(run.number) ? "bg-accent-soft" : ""}`}
            >
              <th scope="row" className="whitespace-nowrap py-2 pr-3 text-left font-semibold tabular-nums">
                #{run.number}
                {run.example && (
                  <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-muted">example</span>
                )}
              </th>
              {world.controls.map((id) => (
                <td key={id} className="whitespace-nowrap py-2 pr-3 tabular-nums">
                  {formatControlValue(id, run.setup[id])}
                </td>
              ))}
              {world.outputs.map((id) => (
                <td key={id} className="whitespace-nowrap py-2 pr-3 text-right font-medium tabular-nums">
                  {run.valid ? formatOutput(id, run.outputs[id]) : "did not slide"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
