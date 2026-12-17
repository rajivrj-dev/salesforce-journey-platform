import Link from "next/link";
import type { Difficulty } from "@/lib/community-rules";
import { difficulties } from "@/lib/community-rules";

const tone: Record<Difficulty, string> = {
  easy: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  medium: "bg-brand-50 text-brand-700 ring-brand-200",
  hard: "bg-gold-100 text-gold-600 ring-gold-400/40",
  expert: "bg-rose-50 text-rose-700 ring-rose-200",
};

export function DifficultyPill({ difficulty, points }: { difficulty: Difficulty; points?: number | null }) {
  const d = difficulties.find((x) => x.id === difficulty)!;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${tone[difficulty]}`}>
      {d.label}
      <span className="font-mono">· {points ?? d.points} pts</span>
    </span>
  );
}

export function TagChip({ tag, active = false, challenges = false }: { tag: string; active?: boolean; challenges?: boolean }) {
  return (
    <Link
      href={`/community?${challenges ? "tab=challenges&" : ""}tag=${encodeURIComponent(tag)}`}
      className={`rounded-md px-2 py-0.5 text-xs font-medium transition ${
        active ? "bg-brand-600 text-white" : "bg-ink-50 text-ink-700 hover:bg-brand-50 hover:text-brand-700"
      }`}
    >
      {tag}
    </Link>
  );
}

export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  // A steady colour per name, from the brand palette.
  const palette = ["#1b41b8", "#2453e0", "#22325a", "#b97a0c", "#0f766e", "#7c3aed"];
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.42, background: palette[h % palette.length] }}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function Byline({ name, points, when, userId }: { name: string; points: number; when: string; userId?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-xs text-ink-500">
      <Avatar name={name} size={22} />
      {userId ? (
        <Link href={`/members/${userId}`} className="relative z-10 font-medium text-ink-700 hover:text-brand-700 hover:underline">
          {name}
        </Link>
      ) : (
        <span className="font-medium text-ink-700">{name}</span>
      )}
      <span className="font-mono" title="Community points">
        {points} pts
      </span>
      <span aria-hidden>·</span>
      <span>{when}</span>
    </span>
  );
}
