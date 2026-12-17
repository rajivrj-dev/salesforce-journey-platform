import type { CSSProperties } from "react";

/** Line icons for the main nav, each with its own hover animation (see "Nav icons" in globals.css). */
const icons: Record<string, { anim: string; d: string[] }> = {
  "/journey": { anim: "icon-bounce", d: ["M12 21s-6-5.6-6-11a6 6 0 1 1 12 0c0 5.4-6 11-6 11Z", "M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"] },
  "/path": { anim: "icon-tilt", d: ["M4 19.5V5a2 2 0 0 1 2-2h14v18H6.5a2.5 2.5 0 0 1 0-5H20"] },
  "/exams": { anim: "icon-pop", d: ["M9 3h6v3H9z", "M8 4.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5.5a1 1 0 0 0-1-1h-2", "m9 13.5 2 2 4-4.5"] },
  "/errors": { anim: "icon-wiggle", d: ["M8 9a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0V9Z", "M12 9v9M4 13h4M16 13h4M5 7l3 2M19 7l-3 2M5 19l3-2M19 19l-3-2"] },
  "/war-rooms": { anim: "icon-pop", d: ["M12 3c3 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-5 1-8Z"] },
  "/incidents": { anim: "icon-wiggle", d: ["M10.3 4.2 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z", "M12 9.5v4M12 17h.01"] },
  "/scenarios": { anim: "icon-tilt", d: ["M6 3v12", "M6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z", "M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z", "M18 9a9 9 0 0 1-9 9"] },
  "/decisions": { anim: "icon-tilt", d: ["M12 3v18M7 21h10", "M5 7h14", "m5 7-3 7a3 3 0 0 0 6 0L5 7ZM19 7l-3 7a3 3 0 0 0 6 0l-3-7Z"] },
  "/community": { anim: "icon-bounce", d: ["M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M2 21a7 7 0 0 1 14 0", "M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3"] },
  "/leaderboard": { anim: "icon-bounce", d: ["M8 21h8M12 17v4", "M7 4h10v5a5 5 0 0 1-10 0V4Z", "M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"] },
  "/labs": { anim: "icon-wiggle", d: ["M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3", "M7 15h10"] },
  "/community/cohorts": { anim: "icon-pop", d: ["M12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z", "M5 20a7 7 0 0 1 14 0", "M5 10a2 2 0 1 0 0-4M19 10a2 2 0 1 0 0-4"] },
  "/talent": { anim: "icon-bounce", d: ["M4 8h16v12H4z", "M9 8V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3", "M4 13h16"] },
  "/gigs": { anim: "icon-tilt", d: ["M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z", "M14 3v5h5M9 13h6M9 17h4"] },
  "/daily": { anim: "icon-pop", d: ["M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14H4V6Z", "M4 10h16M8 2v4M16 2v4", "m9 15 2 2 4-4"] },
  "/leagues": { anim: "icon-bounce", d: ["M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z", "m9 12 2 2 4-4"] },
  "/gauntlet": { anim: "icon-pop", d: ["M3 8l4 4 5-7 5 7 4-4-2 11H5L3 8Z", "M5 19h14"] },
  "/gauntlet/hall-of-fame": { anim: "icon-bounce", d: ["M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9L12 3Z"] },
  "/updates": { anim: "icon-ring", d: ["M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9Z", "M10.3 21a1.9 1.9 0 0 0 3.4 0"] },
};

export function NavIcon({ href, className = "h-3.5 w-3.5" }: { href: string; className?: string }) {
  const icon = icons[href];
  if (!icon) return null;
  return (
    <svg
      viewBox="0 0 24 24"
      className={`nav-icon shrink-0 ${className}`}
      style={{ "--icon-anim": icon.anim } as CSSProperties}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {icon.d.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
