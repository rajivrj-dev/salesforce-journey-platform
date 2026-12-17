import Link from "next/link";

const tabs = [
  ["questions", "Questions", "/community"],
  ["challenges", "Challenges", "/community?tab=challenges"],
  ["talent", "Talent", "/talent"],
  ["gigs", "Gigs", "/gigs"],
] as const;

/** The Community section's tab row, shared by /talent and /gigs (the feed page draws its own). */
export function CommunityTabs({ active }: { active: (typeof tabs)[number][0] }) {
  return (
    <nav className="flex gap-6 border-b border-ink-100" aria-label="Community sections">
      {tabs.map(([id, label, href]) =>
        id === active ? (
          <span key={id} aria-current="page" className="-mb-px border-b-2 border-brand-600 pb-2.5 text-sm font-semibold text-ink-900">
            {label}
          </span>
        ) : (
          <Link key={id} href={href} className="-mb-px border-b-2 border-transparent pb-2.5 text-sm font-semibold text-ink-500 hover:text-ink-900">
            {label}
          </Link>
        ),
      )}
    </nav>
  );
}
