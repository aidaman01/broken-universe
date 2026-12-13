/** A planet with a broken orbit ring. Decorative: the brand name always sits next to it. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="7" fill="currentColor" />
      <path
        d="M4.2 20.5C2.6 17.6 6.9 12.7 13.9 9.6M18.1 8.3C24.8 6.4 29.6 7.2 28.6 10.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M27.6 13.6C25.6 16.4 21.2 19.6 15.6 21.8M11.2 23.2C7.6 24.1 5 23.8 4.6 22.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.45"
      />
    </svg>
  );
}
