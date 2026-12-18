import { LogoMark } from "@/components/logo-mark";

const milestones = ["Admin", "Developer", "Consultant", "Architect"];

/**
 * Full-area loading state: the logo traces its career line while two orbit rings turn.
 * Pure CSS, so it shows before any JavaScript arrives. There is deliberately no app-wide loading.tsx:
 * a boundary around every page held each headline back behind this loader and slowed LCP on phones.
 * It fades in after a short delay so fast page changes never flash it.
 */
export function LogoLoader({ size = "page", className = "" }: { size?: "page" | "section"; className?: string }) {
  if (size === "section") return <SectionLoader className={className} />;
  return (
    <div role="status" aria-live="polite" className={`logo-loader grid min-h-[55vh] place-items-center ${className}`}>
      <div className="flex flex-col items-center gap-6">
        <div className="relative grid h-32 w-32 place-items-center">
          <span className="loader-halo absolute inset-0 rounded-full bg-[radial-gradient(circle,rgb(59_108_245/0.28),transparent_65%)]" />
          <svg viewBox="0 0 128 128" className="absolute inset-0 h-full w-full" aria-hidden>
            <circle className="loader-orbit" cx="64" cy="64" r="58" fill="none" stroke="#b9cffd" strokeWidth="2" strokeLinecap="round" pathLength={100} strokeDasharray="28 72" />
            <circle className="loader-orbit is-reverse" cx="64" cy="64" r="50" fill="none" stroke="#f2b544" strokeWidth="2.5" strokeLinecap="round" pathLength={100} strokeDasharray="12 88" />
          </svg>
          <span className="relative rounded-[18px] shadow-lg shadow-brand-700/30">
            <LogoMark mode="loading" className="block h-16 w-16" />
          </span>
        </div>
        <p className="flex items-center gap-1.5 text-sm font-medium text-ink-500">
          Charting your path to
          <span className="loader-ticker relative inline-block h-5 w-24 overflow-hidden text-left font-semibold text-brand-700">
            {milestones.map((m, i) => (
              <span key={m} style={{ animationDelay: `${i * 1.2}s` }}>{m}</span>
            ))}
          </span>
        </p>
        <span className="sr-only">Loading</span>
      </div>
    </div>
  );
}

/** The same loader, compact, for one part of a page (a Suspense fallback inside a page). */
function SectionLoader({ className }: { className: string }) {
  return (
    <div role="status" aria-live="polite" className={`logo-loader grid min-h-48 place-items-center ${className}`}>
      <div className="relative grid h-20 w-20 place-items-center">
        <span className="loader-halo absolute inset-0 rounded-full bg-[radial-gradient(circle,rgb(59_108_245/0.22),transparent_65%)]" />
        <svg viewBox="0 0 128 128" className="absolute inset-0 h-full w-full" aria-hidden>
          <circle className="loader-orbit" cx="64" cy="64" r="58" fill="none" stroke="#b9cffd" strokeWidth="3" strokeLinecap="round" pathLength={100} strokeDasharray="28 72" />
          <circle className="loader-orbit is-reverse" cx="64" cy="64" r="48" fill="none" stroke="#f2b544" strokeWidth="3.5" strokeLinecap="round" pathLength={100} strokeDasharray="12 88" />
        </svg>
        <span className="relative rounded-xl shadow-md shadow-brand-700/30">
          <LogoMark mode="loading" className="block h-10 w-10" />
        </span>
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
