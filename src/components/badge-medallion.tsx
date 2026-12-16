import type { BadgeTone } from "@/lib/gamification";

type Props = {
  name: string;
  icon: string;
  earned: boolean;
  tone?: BadgeTone;
  /** 0..1, drawn as an arc on locked badges. */
  progress?: number | null;
  size?: "sm" | "md" | "lg";
  caption?: string;
};

const ring = { skill: "#2453e0", gold: "#e09b1a" };
const px = { sm: 36, md: 64, lg: 88 };

/** Circular medallion: navy centre, blue ring for skill badges, gold for incident/rank badges, grey when locked. */
export default function BadgeMedallion({ name, icon, earned, tone = "skill", progress, size = "md", caption }: Props) {
  const d = px[size];
  const r = d / 2 - 3;
  const c = 2 * Math.PI * r;
  const p = earned ? 1 : Math.max(0, Math.min(1, progress ?? 0));
  return (
    <figure className="flex flex-col items-center gap-1.5 text-center" title={caption ? `${name}: ${caption}` : name}>
      <div className="relative" style={{ width: d, height: d }}>
        <svg width={d} height={d} viewBox={`0 0 ${d} ${d}`} aria-hidden>
          <circle cx={d / 2} cy={d / 2} r={r} fill={earned ? "#0f1b33" : "transparent"} stroke="#cbd5e1" strokeWidth={3} />
          {p > 0 && (
            <circle
              cx={d / 2}
              cy={d / 2}
              r={r}
              fill="none"
              stroke={ring[tone]}
              strokeWidth={3}
              strokeDasharray={`${c * p} ${c}`}
              strokeLinecap="round"
              transform={`rotate(-90 ${d / 2} ${d / 2})`}
            />
          )}
        </svg>
        <span
          className={`absolute inset-0 flex items-center justify-center ${earned ? "" : "opacity-35 grayscale"}`}
          style={{ fontSize: d * 0.42 }}
        >
          {icon}
        </span>
      </div>
      {size !== "sm" && (
        <figcaption className="max-w-24 text-xs leading-tight">
          <span className={earned ? "font-semibold" : "text-zinc-500"}>{name}</span>
          <span className="sr-only">{earned ? " (earned)" : " (locked)"}</span>
        </figcaption>
      )}
    </figure>
  );
}
