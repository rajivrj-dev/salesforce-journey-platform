"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppRouter } from "@/lib/use-app-router";
import { useEffect, useId, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { nextRankHint } from "@/lib/gamification";
import { useProgress } from "@/components/progress-provider";
import { Pending } from "@/components/spinner";
import { usePlan } from "@/components/billing/use-plan";

const item =
  "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-ink-700 transition hover:bg-ink-50 hover:text-ink-900 focus-visible:bg-ink-50 focus-visible:outline-none";

/** Header account control: "Sign in" for guests, an avatar that opens the account menu when signed in. */
export default function UserMenu() {
  const p = useProgress();
  if (!p.loaded) return <span className="h-9 w-9" aria-hidden />;
  if (p.signedIn) return <AccountMenu />;
  if (!p.authConfig?.enabled) return null;
  return (
    <Link href="/login" className="rounded-full bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700">
      Sign in
    </Link>
  );
}

function AccountMenu() {
  const p = useProgress();
  const router = useAppRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  // Admin links: asked once, the first time the menu opens (non-admins get a 404).
  const [admin, setAdmin] = useState<boolean | null>(null);
  useEffect(() => {
    if (!open || admin !== null) return;
    fetch("/api/admin/me").then(
      (r) => setAdmin(r.ok),
      () => setAdmin(false),
    );
  }, [open, admin]);

  // Close when the page changes.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }

  // Close on a click outside or Escape (focus goes back to the avatar).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function signOut() {
    setSigningOut(true);
    setSignOutError(false);
    // better-auth reports failures as { error } (and throws only on network errors): only leave once it really worked.
    const ok = await authClient.signOut().then((r) => !r.error, () => false);
    setSigningOut(false);
    if (!ok) return setSignOutError(true);
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  const name = p.user?.name ?? "Learner";
  const initial = name.slice(0, 1).toUpperCase();
  const pct = Math.round(p.toNext * 100);
  const recent = p.earned.slice(-4).reverse();

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Account menu for ${name}`}
        className={`grid h-9 w-9 place-items-center rounded-full bg-brand-600 text-sm font-semibold text-white shadow-sm ring-2 ring-offset-2 ring-offset-white transition hover:bg-brand-700 focus-visible:outline-none ${
          open ? "ring-brand-200" : "ring-transparent focus-visible:ring-brand-200"
        }`}
      >
        {p.user?.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- provider avatars come from arbitrary hosts
          <img src={p.user.image} alt="" className="h-9 w-9 rounded-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          initial
        )}
      </button>

      {open && (
        <div
          id={panelId}
          className="absolute right-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-xl shadow-ink-900/10"
        >
          {/* Who and where you stand */}
          <div className="border-b border-ink-100 bg-gradient-to-br from-brand-50 to-white px-4 py-4">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-600 text-base font-semibold text-white">{initial}</span>
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink-900">{name}</p>
                {p.user?.email && <p className="truncate text-xs text-ink-500">{p.user.email}</p>}
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold-400 to-gold-600 text-[10px] font-bold text-white">
                {p.rankIndex + 1}
              </span>
              <span className="text-sm font-semibold text-ink-900">{p.rank.name}</span>
            </div>
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100"
              role="progressbar"
              aria-label="Progress to next rank"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
            >
              <div className={`h-full rounded-full ${p.examGate !== null ? "bg-gold-500" : "bg-brand-600"}`} style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-ink-500">
              {p.examGate !== null && <span aria-hidden>🔒 </span>}
              {nextRankHint(p)}
            </p>

            <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
              <Stat label="XP" value={p.xp.toLocaleString()} />
              <Stat label="Badges" value={`${p.earned.length}/${p.badges.length}`} />
              <Stat label="Global" value={p.position ? `#${p.position}` : "–"} />
            </dl>

            {recent.length > 0 && (
              <div className="mt-3 flex items-center gap-1.5" aria-label="Latest badges">
                {recent.map((b) => (
                  <span key={b.id} title={b.name} className="grid h-7 w-7 place-items-center rounded-full bg-white text-sm shadow-sm ring-1 ring-ink-100">
                    {b.icon}
                  </span>
                ))}
                <span className="ml-1 text-xs text-ink-500">latest badges</span>
              </div>
            )}
          </div>

          <nav className="p-2" aria-label="Account" onClick={() => setOpen(false)}>
            <Link href="/profile" className={item}>
              <Icon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" />
              Profile and badges
            </Link>
            <Link href="/journey" className={item}>
              <Icon d="M4 19 10 12l4 3 6-9" />
              My journey
            </Link>
            <Link href="/leaderboard" className={item}>
              <Icon d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3" />
              <span className="flex-1">Leaderboard</span>
              {p.position && p.learners ? (
                <span className="text-xs tabular-nums text-ink-500">
                  #{p.position} of {p.learners}
                </span>
              ) : null}
            </Link>
            <PlanLink className={item} />
            <Link href="/certificates" className={item}>
              <Icon d="M12 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm-3 4.5L9 14m6 5.5V14M9 19.5l3-1.5 3 1.5" />
              Certificates
            </Link>
            <Link href="/settings" className={item}>
              <Icon d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.3 7.3 0 0 0-2-1.2L14.5 3h-5l-.4 2.6a7.3 7.3 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1c.6.5 1.3.9 2 1.2l.4 2.6h5l.4-2.6c.7-.3 1.4-.7 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z" />
              Settings
            </Link>
            {admin && (
              <Link href="/admin/questions" className={item}>
                <Icon d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                Manage questions
              </Link>
            )}
            {admin && (
              <Link href="/admin/content" className={item}>
                <Icon d="M4 5h16M4 10h16M4 15h10M4 20h7" />
                Manage content
              </Link>
            )}
            {admin && (
              <Link href="/admin/proctoring" className={item}>
                <Icon d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3Zm-3 9 2 2 4-4" />
                Exam integrity
              </Link>
            )}
          </nav>
          <div className="border-t border-ink-100 p-2">
            <button type="button" onClick={signOut} disabled={signingOut} className={`${item} text-red-700 hover:bg-red-50 hover:text-red-800 disabled:opacity-60`}>
              <Icon d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3" />
              <Pending when={signingOut}>{signingOut ? "Signing out…" : "Log out"}</Pending>
            </button>
            {signOutError && (
              <p role="alert" className="px-3 pb-1 text-xs text-red-600">
                Couldn&apos;t log out. Check your connection and try again.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** "Go Pro" for free members, "Pro membership" for members who have it. Hidden while billing is off. */
function PlanLink({ className }: { className: string }) {
  const { plan } = usePlan();
  if (!plan?.billing) return null;
  return (
    <Link href="/pro" className={className}>
      <Icon d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3Z" />
      <span className="flex-1">{plan.pro ? "Pro membership" : "Go Pro"}</span>
      {plan.pro ? (
        <span className="rounded-full bg-gold-400 px-2 py-0.5 text-[10px] font-bold text-ink-900">PRO</span>
      ) : (
        <span className="text-xs font-semibold text-brand-700">Upgrade</span>
      )}
    </Link>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white px-2 py-1.5 ring-1 ring-ink-100">
      <dd className="text-sm font-semibold tabular-nums text-ink-900">{value}</dd>
      <dt className="text-[11px] text-ink-500">{label}</dt>
    </div>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-ink-500" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
