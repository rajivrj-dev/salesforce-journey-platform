type Side = { title: string; points: string[]; verdict?: string };

/** Two options side by side, e.g. abstract class vs interface. */
export function Compare({ left, right, caption }: { left: Side; right: Side; caption?: string }) {
  return (
    <figure className="not-prose my-8">
      <div className="grid gap-4 md:grid-cols-2">
        {[left, right].map((s, i) => (
          <div
            key={s.title}
            className={`rounded-2xl border bg-white p-5 shadow-sm ${i === 0 ? "border-brand-200" : "border-gold-400/50"}`}
          >
            <p className={`text-xs font-semibold uppercase tracking-wider ${i === 0 ? "text-brand-600" : "text-gold-600"}`}>
              Option {i === 0 ? "A" : "B"}
            </p>
            <h4 className="mt-1 font-display text-lg font-semibold text-ink-900">{s.title}</h4>
            <ul className="mt-3 space-y-2 text-sm text-ink-700">
              {s.points.map((p) => (
                <li key={p} className="flex gap-2">
                  <span aria-hidden className={i === 0 ? "text-brand-500" : "text-gold-500"}>●</span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
            {s.verdict && <p className="mt-4 rounded-lg bg-ink-50 px-3 py-2 text-sm font-medium text-ink-900">{s.verdict}</p>}
          </div>
        ))}
      </div>
      {caption && <figcaption className="mt-3 text-center text-xs text-ink-500">{caption}</figcaption>}
    </figure>
  );
}
