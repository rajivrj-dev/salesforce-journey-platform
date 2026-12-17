/** Small icons for the daily challenge, streak freezes and leagues. */

export function Snowflake({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M12 2v20M4.9 6l14.2 12M4.9 18 19.1 6M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5" />
    </svg>
  );
}

/** A league crest in the tier's colour. */
export function TierCrest({ color, size = 40, label }: { color: string; size?: number; label?: string }) {
  return (
    <svg viewBox="0 0 40 44" width={size} height={size * 1.1} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d="M20 2 4 8v12c0 11 7 18 16 22 9-4 16-11 16-22V8L20 2Z" fill={color} />
      <path d="M20 2 4 8v12c0 11 7 18 16 22V2Z" fill="#fff" opacity="0.18" />
      <path d="m13 21 5 5 9-10" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
