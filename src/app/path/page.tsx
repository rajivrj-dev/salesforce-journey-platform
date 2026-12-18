import Link from "next/link";
import type { Metadata } from "next";
import { levels } from "@/content/registry";
import { getCatalog } from "@/lib/catalog";
import { deepDivesForModule, labsForLevel, modulesForLevel } from "@/lib/catalog-data";
import { FadeIn } from "@/components/fade-in";
import { LevelProgress, ModuleStatus } from "@/components/module-status";
import { ProBadge } from "@/components/billing/pro-badge";

export const metadata: Metadata = { title: "Courses" };

const rankFor = ["Trainee", "Junior Admin", "Developer", "Senior Developer", "Solution Architect", "On-call Architect", "Domain Architect", "Principal Architect"];

export default async function PathPage() {
  const cat = await getCatalog();
  return (
    <div className="space-y-12">
      <header className="max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">The learning path</p>
        <h1 className="mt-2 text-4xl font-semibold text-ink-900">Eight levels from Trainee to Principal Architect</h1>
        <p className="mt-3 text-lg text-ink-500">Each level ends with a promotion. Work through the modules in order, and open a deep dive whenever you want the why behind a topic.</p>
      </header>
      <ol className="relative space-y-8 border-l-2 border-ink-100 pl-8">
        {levels.map((l, i) => {
          const mods = modulesForLevel(cat, l.slug);
          const levelLabs = labsForLevel(cat, l.slug);
          const open = l.status === "available";
          return (
            <li key={l.slug} className="relative">
              <span className={`absolute -left-[49px] top-1 grid h-8 w-8 place-items-center rounded-full border-2 text-xs font-bold ${open ? "border-brand-600 bg-brand-600 text-white" : "border-ink-200 bg-white text-ink-500"}`}>
                {l.number}
              </span>
              <FadeIn delay={Math.min(i * 0.04, 0.2)}>
                <section className={`rounded-3xl border p-6 ${open ? "border-ink-100 bg-white shadow-sm" : "border-dashed border-ink-200 bg-ink-50/50"}`}>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <h2 className="text-2xl font-semibold text-ink-900">{l.title}</h2>
                    <span className="rounded-full bg-gold-100 px-3 py-1 text-xs font-semibold text-gold-600">Promotion: {rankFor[l.number]}</span>
                    <ProBadge level={l.slug} />
                    {!open && <span className="rounded-full bg-ink-100 px-3 py-1 text-xs text-ink-500">Coming soon</span>}
                    {mods.length > 0 && (
                      <span className="ml-auto">
                        <LevelProgress ids={mods.map((m) => `module:${m.slug}`)} />
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-ink-500">{l.summary}</p>
                  {mods.length > 0 && (
                    <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                      {mods.map((m) => {
                        const dives = deepDivesForModule(cat, m.slug).length;
                        return (
                          <li key={m.slug}>
                            <Link href={`/path/${l.slug}/${m.slug}`} className="group block h-full rounded-2xl border border-ink-100 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold uppercase tracking-wider text-ink-500">Module {m.number}</span>
                                <ModuleStatus id={`module:${m.slug}`} />
                              </div>
                              <p className="mt-1 font-display text-lg font-semibold text-ink-900 group-hover:text-brand-700">{m.title}</p>
                              <p className="mt-1 text-sm text-ink-500">{m.summary}</p>
                              {dives > 0 && <p className="mt-2 text-xs font-medium text-brand-700">{dives} deep dive{dives > 1 ? "s" : ""}</p>}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {levelLabs.length > 0 && (
                    <p className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold text-ink-900">Scenario Labs:</span>
                      {levelLabs.map((lab) => (
                        <Link key={lab.slug} href={`/labs/${lab.slug}`} className="rounded-full border border-ink-100 bg-ink-50 px-3 py-1 text-ink-700 hover:border-brand-500 hover:text-brand-700">
                          {lab.title}
                        </Link>
                      ))}
                    </p>
                  )}
                </section>
              </FadeIn>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
