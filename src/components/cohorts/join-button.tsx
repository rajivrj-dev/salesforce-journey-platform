"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/components/community/api";

export function JoinCohortButton({ slug, member, signedIn }: { slug: string; member: boolean; signedIn: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!signedIn) return null;
  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      await call(member ? "/api/cohorts/leave" : "/api/cohorts/join", "POST", { slug });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={toggle}
        className={`rounded-full px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${
          member ? "bg-white text-ink-700 ring-1 ring-ink-200 hover:ring-rose-300" : "bg-brand-600 text-white hover:bg-brand-700"
        }`}
      >
        {member ? "Leave cohort" : "Join cohort"}
      </button>
      {error && <span className="text-xs text-rose-700">{error}</span>}
    </span>
  );
}
