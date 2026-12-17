/**
 * Counts a number from `from` to `to` with an ease-out curve, calling `onUpdate` every frame.
 * A few lines of requestAnimationFrame instead of the motion library's animation engine,
 * so number count-ups don't pull that engine into the first page load. Returns a stop function.
 */
export function tween(from: number, to: number, ms: number, onUpdate: (v: number) => void) {
  const start = performance.now();
  let frame = requestAnimationFrame(function tick(now) {
    const t = Math.min(1, (now - start) / ms);
    onUpdate(from + (to - from) * (1 - (1 - t) ** 3));
    if (t < 1) frame = requestAnimationFrame(tick);
  });
  return () => cancelAnimationFrame(frame);
}
