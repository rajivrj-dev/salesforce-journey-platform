import { MAX_STRIKES, TERMINATED_COOLDOWN_HOURS } from "@/lib/proctor-rules";

/** The proctored-exam rules, shown before starting and before resuming. */
export function ProctorRulesList({ className = "" }: { className?: string }) {
  const warnings = MAX_STRIKES - 1;
  return (
    <ul className={`list-disc space-y-1.5 pl-5 text-sm text-ink-700 ${className}`}>
      <li>The exam runs in full screen on a computer, tablet or Android phone. Close other apps and use one display.</li>
      <li>
        <strong>Stay on the exam.</strong> Switching tab or app, clicking another window or a browser extension (AI helpers
        included), pressing Esc, reloading or leaving the page counts as leaving.{" "}
        {warnings === 1 ? "The first time is a warning." : warnings > 1 ? `You get ${warnings} warnings.` : ""} The{" "}
        {warnings ? "next" : "first"} time ends the attempt as a fail, with a {TERMINATED_COOLDOWN_HOURS}-hour wait before you can retry.
      </li>
      <li>Copying, right-click, printing and developer tools are blocked. Trying them is recorded for review.</li>
      <li>No AI tools, notes, search or other people. Answers must be your own.</li>
      <li>Everything the page notices is logged with your attempt, and an admin reviews flagged attempts. A pass can be withdrawn after review.</li>
      <li>There is no camera or screen recording. We only log events in this page, such as leaving full screen.</li>
    </ul>
  );
}
