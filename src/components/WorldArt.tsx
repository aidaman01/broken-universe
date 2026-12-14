import type { WorldCard } from "@/lib/site";

/** Small line illustrations for the world cards. Decorative only. */
export function WorldArt({ id, className }: { id: WorldCard["id"]; className?: string }) {
  if (id === "drop-tower") {
    return (
      <svg viewBox="0 0 120 90" className={className} aria-hidden="true" focusable="false">
        <line x1="10" y1="82" x2="110" y2="82" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
        <rect x="34" y="10" width="14" height="72" rx="2" fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" />
        {[24, 38, 52, 66].map((y) => (
          <line key={y} x1="48" y1={y} x2="54" y2={y} stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" />
        ))}
        <line x1="76" y1="20" x2="76" y2="60" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" strokeDasharray="3 4" />
        <circle cx="76" cy="64" r="7" fill="currentColor" />
      </svg>
    );
  }
  if (id === "ramp") {
    return (
      <svg viewBox="0 0 120 90" className={className} aria-hidden="true" focusable="false">
        <line x1="10" y1="82" x2="110" y2="82" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
        <path d="M18 82 L18 26 L104 82 Z" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" strokeLinejoin="round" />
        <g transform="translate(46 44) rotate(33)">
          <rect x="-8" y="-14" width="16" height="14" rx="2" fill="currentColor" />
        </g>
        <line x1="20" y1="18" x2="58" y2="43" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" strokeDasharray="3 4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 90" className={className} aria-hidden="true" focusable="false">
      <line x1="30" y1="10" x2="90" y2="10" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2" />
      <path d="M38 66 A 50 50 0 0 0 82 66" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" strokeDasharray="3 4" />
      <line x1="60" y1="10" x2="78" y2="66" stroke="currentColor" strokeOpacity="0.7" strokeWidth="2" />
      <circle cx="60" cy="10" r="2.5" fill="currentColor" />
      <circle cx="78" cy="68" r="7" fill="currentColor" />
    </svg>
  );
}
