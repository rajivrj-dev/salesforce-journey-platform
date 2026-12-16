/**
 * Community rules shared by the server and the browser: points, limits, tags and input checks.
 * Client-safe (no server imports). See the plan doc for the reasoning behind each number.
 */

export type PostKind = "question" | "challenge";
export type Difficulty = "easy" | "medium" | "hard" | "expert";
export type VoteTarget = "post" | "answer";

export const difficulties: { id: Difficulty; label: string; points: number }[] = [
  { id: "easy", label: "Easy", points: 50 },
  { id: "medium", label: "Medium", points: 100 },
  { id: "hard", label: "Hard", points: 200 },
  { id: "expert", label: "Expert", points: 400 },
];

export const pointsFor = (d: Difficulty) => difficulties.find((x) => x.id === d)!.points;

/** Ledger reasons and the points each one gives. Challenge points come from the challenge itself. */
export const REP = {
  question_upvoted: 5,
  answer_upvoted: 10,
  /** A post-submit discussion explanation (lab, war room or decision) upvoted. */
  explanation_upvoted: 10,
  /** A reader marked a foundation-lab explanation "clear for beginners". */
  beginner_clear: 5,
  /** The explanation's author marked your peer review helpful. */
  review_helpful: 15,
  downvoted: -2,
  downvote_cast: -1,
  answer_accepted: 15,
  accepted_answer: 2,
} as const;

export type RepReason = keyof typeof REP | "challenge_solved";

export const repLabel: Record<RepReason, string> = {
  question_upvoted: "Question upvoted",
  answer_upvoted: "Answer upvoted",
  explanation_upvoted: "Explanation upvoted",
  beginner_clear: "Clear for beginners",
  review_helpful: "Helpful peer review",
  downvoted: "Downvoted",
  downvote_cast: "You downvoted",
  answer_accepted: "Answer accepted",
  accepted_answer: "Accepted an answer",
  challenge_solved: "Challenge solved",
};

/** Points from votes are capped per day; accepted answers and challenges are not. */
export const DAILY_VOTE_POINTS_CAP = 200;
export const DOWNVOTE_MIN_POINTS = 50;
/** Accounts younger than this can't vote (stops throwaway accounts from boosting a friend). */
export const VOTE_MIN_ACCOUNT_AGE_HOURS = 24;
/** Members below this many points can include only a few links (stops link spam). */
export const LINKS_MIN_POINTS = 10;
export const NEW_MEMBER_MAX_LINKS = 2;
/** Distinct member flags that hide an item until an admin reviews it. */
export const FLAGS_TO_HIDE = 3;

/** Per member, per rolling 24 hours. */
export const DAILY_LIMITS = { question: 10, answer: 40, comment: 60, vote: 80, report: 20 } as const;

export const LIMITS = {
  title: { min: 10, max: 150 },
  body: { min: 20, max: 20_000 },
  comment: { min: 2, max: 600 },
  tags: 5,
  tag: 24,
  reason: 200,
} as const;

export const PAGE_SIZE = 20;

export const suggestedTags = [
  "apex",
  "triggers",
  "soql",
  "lwc",
  "flow",
  "integration",
  "security",
  "data-model",
  "testing",
  "deployment",
  "governor-limits",
  "async",
  "architecture",
  "service-cloud",
  "sales-cloud",
  "experience-cloud",
  "agentforce",
  "admin",
  "career",
];

export const reportReasons = [
  "Spam or advertising",
  "Rude or abusive",
  "Contains credentials or customer data",
  "Shares exam questions or answers",
  "Off-topic",
];

/** Lowercase, hyphenated, deduplicated tags; anything else is dropped. */
export function cleanTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out = new Set<string>();
  for (const raw of input) {
    if (typeof raw !== "string") continue;
    const t = raw
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, "-")
      .replace(/[^a-z0-9-]/g, "")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, LIMITS.tag);
    if (t) out.add(t);
    if (out.size >= LIMITS.tags) break;
  }
  return [...out];
}

export const countLinks = (text: string) => (text.match(/https?:\/\/|www\./gi) ?? []).length;

/**
 * Patterns that look like real secrets. Posts are public to every member, so a pasted
 * session id or private key is blocked before it is saved.
 */
const secretPatterns: { label: string; re: RegExp }[] = [
  { label: "a Salesforce session id", re: /\b00D[a-zA-Z0-9]{12,15}![a-zA-Z0-9._]{40,}/ },
  { label: "a private key", re: /-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/ },
  { label: "an AWS access key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: "an API key", re: /\b(?:sk|pk|rk)_(?:live|test)_[a-zA-Z0-9]{16,}/ },
  { label: "a GitHub token", re: /\bgh[pousr]_[A-Za-z0-9]{30,}/ },
  { label: "a JWT or access token", re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  {
    label: "a password or client secret",
    re: /\b(?:password|passwd|client_secret|clientsecret|security_token)\b["']?\s*[:=]\s*["']?(?!\*+|x+|<|\$|\{|your|changeme|redacted|placeholder)[^\s"'<>]{6,}/i,
  },
];

/** The kind of secret a text seems to contain, or null. */
export function findSecret(text: string): string | null {
  for (const p of secretPatterns) if (p.re.test(text)) return p.label;
  return null;
}

type Check = { ok: true } | { ok: false; message: string };

const between = (s: string, { min, max }: { min: number; max: number }) => s.length >= min && s.length <= max;

export function checkTitle(title: string): Check {
  if (!between(title, LIMITS.title)) return { ok: false, message: `Titles need ${LIMITS.title.min} to ${LIMITS.title.max} characters.` };
  return { ok: true };
}

export function checkBody(body: string): Check {
  if (!between(body, LIMITS.body))
    return { ok: false, message: `Write at least ${LIMITS.body.min} characters (at most ${LIMITS.body.max.toLocaleString("en")}).` };
  const secret = findSecret(body);
  if (secret) return { ok: false, message: `This looks like it contains ${secret}. Remove it before posting: everyone can read posts.` };
  return { ok: true };
}

export function checkComment(body: string): Check {
  if (!between(body, LIMITS.comment)) return { ok: false, message: `Comments need ${LIMITS.comment.min} to ${LIMITS.comment.max} characters.` };
  const secret = findSecret(body);
  if (secret) return { ok: false, message: `This looks like it contains ${secret}. Remove it before posting.` };
  return { ok: true };
}

/** "3 hours ago", short and stable for server and client. */
export function ago(date: Date | string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(date).getTime()) / 1000));
  if (s < 60) return "just now";
  const units: [number, string][] = [
    [60 * 60 * 24 * 365, "year"],
    [60 * 60 * 24 * 30, "month"],
    [60 * 60 * 24 * 7, "week"],
    [60 * 60 * 24, "day"],
    [60 * 60, "hour"],
    [60, "minute"],
  ];
  for (const [size, name] of units) {
    const n = Math.floor(s / size);
    if (n >= 1) return `${n} ${name}${n > 1 ? "s" : ""} ago`;
  }
  return "just now";
}
