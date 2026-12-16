import { Flow } from "@/components/flow";

/** A step-by-step diagnosis path, e.g. OWD -> Role Hierarchy -> Sharing Rule, drawn as an animated flow. */
export function DebugFlow({ title, steps }: { title?: string; steps: string[] }) {
  return (
    <div className="not-prose">
      {title && <p className="mb-[-1rem] mt-6 text-sm font-semibold text-ink-900">{title}</p>}
      <Flow steps={steps} direction="vertical" />
    </div>
  );
}
