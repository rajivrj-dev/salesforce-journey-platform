import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Community rules" };

const rules: { title: string; body: string }[] = [
  {
    title: "Never share live exam questions or answers",
    body: "Level exams decide badges and promotions, so they must stay fair. Don't post exam questions, answer keys, screenshots or 'dumps', even paraphrased. Posts that copy exam text are blocked automatically, and members can flag anything that slips through.",
  },
  {
    title: "Submit first, then discuss",
    body: "Lab, war room and decision discussions open only after you submit your own answer. Don't paste another member's reasoning into places where people haven't attempted it yet.",
  },
  {
    title: "No secrets or customer data",
    body: "Never post session ids, passwords, tokens, private keys or real customer records. Use GlobalMart or made-up examples. Posts that look like they contain secrets are blocked.",
  },
  {
    title: "Explain the why",
    body: "Say what breaks, under which conditions, and why you ruled out the closest option. Good explanations teach beginners and convince architects.",
  },
  {
    title: "Give feedback you'd want to receive",
    body: "Peer reviews name what's strong, the risk missed and one concrete suggestion. Critique the design, never the person.",
  },
  {
    title: "Points are for helping, not farming",
    body: "Community and Collaboration points come from other members finding your help useful. They never add XP, exam results or rank. Vote rings, sock-puppet accounts and trading votes get points removed.",
  },
];

export default function GuidelinesPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-2">
        <Link href="/community" className="text-sm text-brand-700 hover:underline">
          ← Community
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Community rules</h1>
        <p className="text-ink-500">Short, because they matter. Moderators remove posts that break them, along with the points they earned.</p>
      </header>
      <ol className="space-y-4">
        {rules.map((r, i) => (
          <li key={r.title} className="flex gap-4 rounded-2xl border border-ink-100 bg-white p-5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink-900 text-sm font-bold text-white">{i + 1}</span>
            <div>
              <h2 className="font-semibold text-ink-900">{r.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-700">{r.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-sm text-ink-500">
        See something that breaks a rule? Use <span className="font-semibold">⋯ → Flag for a moderator</span> on the post. &quot;Shares exam questions or answers&quot; goes to the top of the queue.
      </p>
    </div>
  );
}
