"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  // Signed-out visitors only see the landing page, so there is nothing to navigate to.
  if (!p.signedIn && p.authConfig?.enabled !== false) return null;
  return (
    <nav className="order-last flex w-full gap-1 overflow-x-auto text-sm md:order-none md:w-auto">
      {nav.map((n) => {
        const active = path === n.href || path.startsWith(n.href + "/");
        return (
          <Link
            key={n.href}
            href={n.href}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 lg:px-2.5 transition ${
              active ? "bg-brand-50 font-medium text-brand-700" : "text-ink-500 hover:bg-ink-50 hover:text-ink-900"
            }`}
          >
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
