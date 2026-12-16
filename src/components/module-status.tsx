"use client";

import { useProgress } from "@/lib/progress";

export function ModuleStatus({ id }: { id: string }) {
  const p = useProgress();
  return p.isDone(id) ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">✓ Done</span>
  ) : (
    <span className="rounded-full bg-ink-50 px-2 py-0.5 text-[11px] font-medium text-ink-500">Not started</span>
  );
}

export function LevelProgress({ ids }: { ids: string[] }) {
  const p = useProgress();
  const done = ids.filter((id) => p.isDone(id)).length;
  const pct = ids.length ? done / ids.length : 0;
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 w-32 overflow-hidden rounded-full bg-ink-100">
        <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-700" style={{ width: `${pct * 100}%` }} />
      </div>
      <span className="text-xs tabular-nums text-ink-500">
        {done}/{ids.length} done
      </span>
    </div>
  );
}
