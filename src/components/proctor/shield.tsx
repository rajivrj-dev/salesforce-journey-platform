/**
 * Covers the questions whenever the learner is out of full screen or the window lost focus.
 * `what` names the thing being proctored in the copy ("exam", "trial").
 */
export function Shield({ strikes, maxStrikes, onReturn, what = "exam" }: { strikes: number; maxStrikes: number; onReturn: () => void; what?: string }) {
  const left = maxStrikes - strikes;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-ink-900/90 p-6 text-center backdrop-blur" role="alertdialog" aria-modal="true" aria-labelledby="shield-title">
      <div className="max-w-md space-y-4 rounded-3xl bg-white p-8 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-red-600">{what[0].toUpperCase() + what.slice(1)} paused</p>
        <h2 id="shield-title" className="text-xl font-semibold text-ink-900">
          {strikes > 0 ? `You left the ${what}` : "Return to full screen"}
        </h2>
        <p className="text-sm text-ink-500">
          {strikes > 0
            ? left <= 1
              ? `This was your warning. If you leave full screen, switch tab or app, or click outside the ${what} again, the attempt ends as a fail.`
              : `You have ${left - 1} warning${left - 1 === 1 ? "" : "s"} left.`
            : "The questions are hidden until you're back in full screen. The timer keeps running."}
        </p>
        <button onClick={onReturn} className="rounded-full bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white">
          Return to the {what}
        </button>
      </div>
    </div>
  );
}

/** Faint repeating name and attempt id, so photos or screenshots of questions are traceable. */
export function Watermark({ text }: { text: string }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-hidden opacity-[0.05]">
      <div className="-rotate-[20deg] text-sm font-semibold leading-[5rem] text-ink-900" style={{ width: "200%", marginLeft: "-50%" }}>
        {Array.from({ length: 40 }, (_, i) => (
          <p key={i} className="whitespace-nowrap">
            {`${text}    `.repeat(8)}
          </p>
        ))}
      </div>
    </div>
  );
}
