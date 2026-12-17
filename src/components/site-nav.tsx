"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { NavIcon } from "@/components/nav-icon";
import { useProgress } from "@/components/progress-provider";

const nav = [
  { href: "/journey", label: "My journey" },
  { href: "/path", label: "Courses" },
  { href: "/exams", label: "Exams" },
  { href: "/errors", label: "Error Encyclopedia" },
  { href: "/war-rooms", label: "War Rooms" },
  { href: "/incidents", label: "Incidents" },
  { href: "/scenarios", label: "Scenarios" },
  { href: "/decisions", label: "Decisions" },
  { href: "/community", label: "Community" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/updates", label: "Updates" },
];

export function SiteNav() {
  const path = usePathname();
  const p = useProgress();
  const reduce = useReducedMotion();
  // Signed-out visitors only see the landing page, so there is nothing to navigate to.
  if (!p.signedIn && p.authConfig?.enabled !== false) return null;
  return (
    <nav className="order-last -mx-3 flex w-[calc(100%+1.5rem)] gap-1 overflow-x-auto text-sm">
      {nav.map((n) => {
        const active = path === n.href || path.startsWith(n.href + "/");
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={`nav-link relative isolate flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 lg:px-2.5 ${
              active ? "font-medium text-brand-700" : "text-ink-500 hover:bg-ink-50 hover:text-ink-900"
            }`}
          >
            {active && (
              // The active pill glides from the old tab to the new one.
              <motion.span
                layoutId="nav-pill"
                className="absolute inset-0 -z-10 rounded-full bg-brand-50 ring-1 ring-brand-100"
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <NavIcon href={n.href} />
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
