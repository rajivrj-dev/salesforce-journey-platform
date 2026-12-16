"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const nav = [
  { href: "/journey", label: "My journey" },
  { href: "/path", label: "Courses" },
  { href: "/errors", label: "Error Encyclopedia" },
  { href: "/war-rooms", label: "War Rooms" },
  { href: "/incidents", label: "Incidents" },
  { href: "/scenarios", label: "Scenarios" },
  { href: "/decisions", label: "Decisions" },
  { href: "/leaderboard", label: "Leaderboard" },
];

export function SiteNav() {
  const path = usePathname();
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
