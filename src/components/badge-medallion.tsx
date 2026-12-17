import type { BadgeTone } from "@/lib/gamification";

/** Circular medallion used for badges and ranks. Blue ring = skill, gold ring = rank or incident, crimson = Gauntlet (ultimate). */
export function BadgeMedallion({
  label,
  earned,
  tone = "blue",
  size = 64,
  glyph,
}: {
  label: string;
  earned: boolean;
  tone?: BadgeTone;
  size?: number;
  glyph?: string;
}) {
  const ring = tone === "gold" ? "#e09b1a" : tone === "ultimate" ? "#b4233c" : "#2453e0";
  const initials = glyph ?? label.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`${label}${earned ? "" : " (locked)"}`} className={earned ? "drop-shadow-md" : "opacity-60"}>
      <defs>
        <linearGradient id={`g-${tone}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22325a" />
          <stop offset="1" stopColor="#0f1b33" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={earned ? ring : "#e3e9f5"} />
      <circle cx="32" cy="32" r="25" fill={earned ? `url(#g-${tone})` : "#f2f5fb"} stroke={earned ? "#fff" : "#c5d1e8"} strokeWidth="1.5" />
      {earned && (
        <path d="M32 9 l2 4 4 .6-3 2.8.8 4.2-3.8-2-3.8 2 .8-4.2-3-2.8 4-.6z" fill="#f2b544" transform="translate(0 -3) scale(1)" />
      )}
      <text x="32" y="38" textAnchor="middle" fontSize="15" fontWeight="700" fill={earned ? "#fff" : "#8a9ab8"} fontFamily="system-ui, sans-serif">
        {earned ? initials : "🔒"}
      </text>
    </svg>
  );
}
