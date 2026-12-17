/**
 * Proctoring rules shared by the browser and the server. Client-safe.
 *
 * A web page can't see browser extensions, other devices or other apps. What it can see is the
 * moment the learner leaves it: switching tab or app, clicking into an extension's panel,
 * leaving full screen, or navigating away. Those are strikes. The first strike is a warning,
 * the second ends the attempt as a fail. Copy attempts, blocked shortcuts and open developer
 * tools are flags: the attempt goes on but an admin reviews it.
 */

/** Strikes that end the attempt. 2 = one warning, then terminate. */
export const MAX_STRIKES = 2;

/** One action often fires several events (blur + hidden + fullscreen exit): count it once. */
export const STRIKE_DEDUPE_MS = 4000;

export const HEARTBEAT_MS = 15_000;
/** A silence longer than this while the attempt is open is flagged. */
export const HEARTBEAT_GAP_MS = 50_000;

/** Wait after a terminated attempt before the next one, unless an admin excuses it. */
export const TERMINATED_COOLDOWN_HOURS = 24;

export const STRIKE_TYPES = ["tab_hidden", "window_blur", "fullscreen_exit", "page_left", "resumed"] as const;
export const FLAG_TYPES = ["copy", "cut", "paste", "context_menu", "blocked_shortcut", "print_screen", "devtools", "heartbeat_gap", "missing_heartbeats"] as const;
export const INFO_TYPES = ["begin", "heartbeat", "dom_injection", "extended_display", "warning_acknowledged"] as const;

export type StrikeType = (typeof STRIKE_TYPES)[number];
export type FlagType = (typeof FLAG_TYPES)[number];
export type ProctorEventType = StrikeType | FlagType | (typeof INFO_TYPES)[number];

export function severityOf(type: string): "strike" | "flag" | "info" | null {
  if ((STRIKE_TYPES as readonly string[]).includes(type)) return "strike";
  if ((FLAG_TYPES as readonly string[]).includes(type)) return "flag";
  if ((INFO_TYPES as readonly string[]).includes(type)) return "info";
  return null;
}

/** Plain-English labels, for the learner's warning and the admin timeline. */
export const EVENT_LABELS: Record<ProctorEventType, string> = {
  tab_hidden: "Switched to another tab or app, or minimised the window",
  window_blur: "Clicked outside the exam (another app, window, or a browser extension panel)",
  fullscreen_exit: "Left full screen",
  page_left: "Left or reloaded the exam page",
  resumed: "Reopened the exam after leaving it",
  copy: "Tried to copy exam text",
  cut: "Tried to cut exam text",
  paste: "Tried to paste",
  context_menu: "Tried to open the right-click menu",
  blocked_shortcut: "Used a blocked keyboard shortcut",
  print_screen: "Pressed Print Screen",
  devtools: "Developer tools looked open",
  heartbeat_gap: "The exam page went silent (no check-in from the browser)",
  missing_heartbeats: "Too few check-ins for the time spent (proctoring may have been bypassed)",
  begin: "Started the proctored session",
  heartbeat: "Check-in",
  dom_injection: "Something (often a browser extension) added elements to the exam page",
  extended_display: "A second display was connected",
  warning_acknowledged: "Acknowledged the warning and returned to full screen",
};

export type ProctorState = {
  status: "active" | "clean" | "flagged" | "terminated";
  strikes: number;
  maxStrikes: number;
  endReason: string | null;
};
