/**
 * How rare a clear is: a thin single-hue bar for the clear rate, with the counts beside it in text
 * (the bar never carries the number alone). One series, so no legend.
 */
export function RarityMeter({ clears, challengers, dark = false }: { clears: number; challengers: number; dark?: boolean }) {
  const rate = challengers ? clears / challengers : 0;
  const pct = Math.round(rate * 100);
  const label = challengers
    ? `Cleared by ${clears} of ${challengers} challenger${challengers === 1 ? "" : "s"} (${pct}%)`
    : "No one has attempted this trial yet";
  return (
    <div title={label}>
      <div className={`flex items-baseline justify-between text-xs ${dark ? "text-ink-200" : "text-ink-500"}`}>
        <span>Clear rate</span>
        <span className={`tabular-nums font-semibold ${dark ? "text-white" : "text-ink-900"}`}>{challengers ? `${pct}%` : "—"}</span>
      </div>
      <div
        className={`mt-1.5 h-1.5 overflow-hidden rounded-full ${dark ? "bg-white/10" : "bg-ink-100"}`}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={label}
      >
        {/* At least a sliver when someone has cleared it, so 1 in 500 still shows. */}
        <div className={`h-full rounded-full ${dark ? "bg-[#ef5d75]" : "bg-[#b4233c]"}`} style={{ width: clears ? `${Math.max(3, pct)}%` : 0 }} />
      </div>
      <p className={`mt-1.5 text-xs ${dark ? "text-ink-200" : "text-ink-500"}`}>{label}</p>
    </div>
  );
}
