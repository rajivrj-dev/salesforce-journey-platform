/** A vertical step-by-step diagnosis path, e.g. OWD -> Role Hierarchy -> Sharing Rule. */
export function DebugFlow({ title, steps }: { title?: string; steps: string[] }) {
  return (
    <figure className="not-prose my-6">
      {title && <figcaption className="mb-3 text-sm font-semibold">{title}</figcaption>}
      <ol className="flex flex-col items-start gap-0">
        {steps.map((step, i) => (
          <li key={step} className="flex flex-col items-start">
            <span className="rounded-md border border-sky-300 bg-sky-50 px-3 py-1.5 text-sm font-medium text-sky-950 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-100">
              {i + 1}. {step}
            </span>
            {i < steps.length - 1 && (
              <span aria-hidden className="ml-6 h-5 border-l-2 border-sky-300 dark:border-sky-800" />
            )}
          </li>
        ))}
      </ol>
    </figure>
  );
}
