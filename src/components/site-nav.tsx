"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { NavIcon } from "@/components/nav-icon";
import { useProgress } from "@/components/progress-provider";

type Item = { href: string; label: string; desc: string };
type Group = { label: string; items: Item[] };

const home: Item = { href: "/journey", label: "My journey", desc: "Your map, rank and next step" };

const groups: Group[] = [
  {
    label: "Learn",
    items: [
      { href: "/path", label: "Courses", desc: "Eight levels, Trainee to Architect" },
      { href: "/exams", label: "Exams", desc: "Timed level exams that unlock ranks" },
      { href: "/updates", label: "Salesforce updates", desc: "What changed in recent releases" },
    ],
  },
  {
    label: "Practice",
    items: [
      { href: "/daily", label: "Daily challenge", desc: "Five questions, five minutes, every day" },
      { href: "/gauntlet", label: "The Gauntlet", desc: "Elite trials for the rarest badges" },
      { href: "/labs", label: "Scenario Labs", desc: "Hands-on labs with peer review" },
      { href: "/scenarios", label: "Scenarios", desc: "Real project questions by level" },
      { href: "/war-rooms", label: "War Rooms", desc: "Fix a live production outage" },
      { href: "/incidents", label: "Incidents", desc: "Post-mortems of real failures" },
      { href: "/decisions", label: "Decisions", desc: "Make the architect's call" },
      { href: "/errors", label: "Error Encyclopedia", desc: "What each error means and the fix" },
    ],
  },
  {
    label: "Community",
    items: [
      { href: "/community", label: "Q&A", desc: "Ask, answer and earn points" },
      { href: "/community/cohorts", label: "Cohorts", desc: "Study with a small group" },
      { href: "/leagues", label: "Weekly league", desc: "Climb your group, earn promotion" },
      { href: "/leaderboard", label: "Leaderboard", desc: "See where you rank" },
      { href: "/gauntlet/hall-of-fame", label: "Hall of Fame", desc: "Members who cleared the Gauntlet" },
    ],
  },
  {
    label: "Talent",
    items: [
      { href: "/talent", label: "Find talent", desc: "Browse member profiles" },
      { href: "/gigs", label: "Gigs", desc: "Post or pick up Salesforce work" },
    ],
  },
];

const all = [home, ...groups.flatMap((g) => g.items)];

/** The nav item for the current page: the longest href that prefixes the path (so /community/cohorts beats /community). */
function activeHref(path: string): string | undefined {
  return all
    .filter((i) => path === i.href || path.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

function useNavVisible() {
  const p = useProgress();
  // Signed-out visitors only see the landing page, so there is nothing to navigate to.
  return p.signedIn || p.authConfig?.enabled === false;
}

const noop = () => () => {};

const spring = { type: "spring", stiffness: 520, damping: 38 } as const;

/** Desktop nav: one direct link plus four grouped menus that open on hover or click. */
export function SiteNav() {
  const path = usePathname();
  const visible = useNavVisible();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastPointer = useRef<string>("");
  const root = useRef<HTMLElement>(null);
  const baseId = useId();
  const current = activeHref(path);

  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(null);
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      root.current?.querySelector<HTMLButtonElement>(`[data-trigger="${open}"]`)?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  if (!visible) return null;

  const hoverOpen = (label: string, e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(closeTimer.current);
    setOpen(label);
  };
  const hoverClose = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(null), 160);
  };
  const t = reduce ? { duration: 0 } : spring;

  const pill = (key: string) =>
    hover === key && (
      <m.span layoutId="nav-hover" transition={t} className="absolute inset-0 -z-10 rounded-full bg-ink-50" />
    );
  const underline = (on: boolean) =>
    on && <m.span layoutId="nav-active" transition={t} className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-brand-600" />;

  return (
    <nav
      ref={root}
      aria-label="Main"
      className="hidden lg:block"
      onPointerLeave={(e) => { setHover(null); hoverClose(e); }}
      // Keyboard users: close the menu once focus moves out of the nav.
      onBlur={(e) => { if (!root.current?.contains(e.relatedTarget as Node | null)) setOpen(null); }}
    >
      <ul className="flex items-center gap-0.5 text-sm">
        <li className="relative" onPointerEnter={(e) => { setHover(home.href); if (e.pointerType === "mouse") setOpen(null); }}>
          <Link
            href={home.href}
            aria-current={current === home.href ? "page" : undefined}
            className={`nav-link relative isolate flex items-center gap-1.5 rounded-full px-3 py-2 font-medium ${current === home.href ? "text-brand-700" : "text-ink-700 hover:text-ink-900"}`}
          >
            {pill(home.href)}
            <NavIcon href={home.href} />
            {home.label}
            {underline(current === home.href)}
          </Link>
        </li>
        {groups.map((g) => {
          const isOpen = open === g.label;
          const inGroup = g.items.some((i) => i.href === current);
          const panelId = `${baseId}-${g.label}`;
          return (
            <li key={g.label} className="relative" onPointerEnter={(e) => { setHover(g.label); hoverOpen(g.label, e); }}>
              <button
                type="button"
                data-trigger={g.label}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onPointerDown={(e) => { lastPointer.current = e.pointerType; }}
                // A mouse already opened it on hover, so a click keeps it open; touch and keyboard toggle.
                onClick={(e) => setOpen(e.detail > 0 && lastPointer.current === "mouse" ? g.label : isOpen ? null : g.label)}
                className={`relative isolate flex items-center gap-1 rounded-full px-3 py-2 font-medium ${inGroup || isOpen ? "text-brand-700" : "text-ink-700 hover:text-ink-900"}`}
              >
                {pill(g.label)}
                {g.label}
                <svg viewBox="0 0 12 12" aria-hidden className={`chev h-3 w-3 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}>
                  <path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {underline(inGroup)}
              </button>
              <AnimatePresence>
                {isOpen && (
                  <m.div
                    id={panelId}
                    initial={reduce ? false : { opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.12 } }}
                    transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 480, damping: 34 }}
                    style={{ transformOrigin: "top left" }}
                    className="absolute left-0 top-full z-50 pt-3"
                  >
                    <ul className={`grid gap-1 rounded-2xl border border-ink-100 bg-white p-2 shadow-xl shadow-ink-900/10 ${g.items.length > 3 ? "w-[34rem] grid-cols-2" : "w-72"}`}>
                      {g.items.map((i, n) => (
                        <m.li
                          key={i.href}
                          initial={reduce ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: reduce ? 0 : 0.03 * n, duration: 0.2 }}
                        >
                          <NavCard item={i} active={i.href === current} />
                        </m.li>
                      ))}
                    </ul>
                  </m.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function NavCard({ item, active, compact = false }: { item: Item; active: boolean; compact?: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`nav-link group flex gap-3 rounded-xl transition-colors ${compact ? "items-center p-2" : "items-start p-2.5"} ${active ? "bg-brand-50" : "hover:bg-ink-50"}`}
    >
      <span className={`grid ${compact ? "h-8 w-8" : "h-9 w-9"} shrink-0 place-items-center rounded-lg transition-colors ${active ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-700 group-hover:bg-brand-100"}`}>
        <NavIcon href={item.href} className="h-[18px] w-[18px]" />
      </span>
      <span className="min-w-0">
        <span className={`block text-sm font-semibold ${active ? "text-brand-700" : "text-ink-900"}`}>{item.label}</span>
        {!compact && <span className="block text-xs leading-5 text-ink-500">{item.desc}</span>}
      </span>
    </Link>
  );
}

/** Phones and tablets: a menu button that drops down a sheet with every section. */
export function MobileNav() {
  const path = usePathname();
  const visible = useNavVisible();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const current = activeHref(path);
  const sheetId = useId();
  const mounted = useSyncExternalStore(noop, () => true, () => false); // false during SSR and hydration

  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    // The sheet is hidden from lg up: close it there so the scroll lock never outlives it.
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && setOpen(false);
    wide.addEventListener("change", onWide);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  if (!visible) return null;
  const line = "absolute left-1/2 h-0.5 w-5 -translate-x-1/2 rounded-full bg-current transition-all duration-300";

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls={sheetId}
        onClick={() => setOpen(!open)}
        className="relative grid h-10 w-10 place-items-center rounded-full text-ink-700 hover:bg-ink-50"
      >
        <span className={`${line} ${open ? "top-1/2 rotate-45" : "top-[13px]"}`} />
        <span className={`${line} top-1/2 -mt-px ${open ? "opacity-0" : ""}`} />
        <span className={`${line} ${open ? "top-1/2 -rotate-45" : "bottom-[13px]"}`} />
      </button>
      {/* Portaled to <body>: the header's backdrop-filter would otherwise trap these fixed layers inside it. */}
      {mounted && createPortal(
      <AnimatePresence>
        {open && (
          <>
            <m.div
              key="scrim"
              aria-hidden
              onClick={() => setOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-x-0 bottom-0 top-[var(--header-h)] z-30 bg-ink-900/20 backdrop-blur-[2px]"
            />
            <m.nav
              key="sheet"
              id={sheetId}
              aria-label="Main"
              initial={reduce ? false : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -8, transition: { duration: 0.15 } }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
              className="fixed inset-x-0 top-[var(--header-h)] z-40 max-h-[calc(100dvh-var(--header-h))] overflow-y-auto border-b border-ink-100 bg-white px-5 pb-6 pt-3 shadow-xl"
            >
              <NavCard item={home} active={current === home.href} compact />
              {groups.map((g, gi) => (
                <m.section
                  key={g.label}
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduce ? 0 : 0.04 * (gi + 1), duration: 0.22 }}
                  className="mt-3"
                >
                  <p className="px-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-500">{g.label}</p>
                  <ul className="mt-1 grid grid-cols-2 gap-1">
                    {g.items.map((i) => (
                      <li key={i.href}>
                        <NavCard item={i} active={i.href === current} compact />
                      </li>
                    ))}
                  </ul>
                </m.section>
              ))}
            </m.nav>
          </>
        )}
      </AnimatePresence>,
      document.body,
      )}
    </div>
  );
}
