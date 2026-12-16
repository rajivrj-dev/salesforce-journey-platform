import "server-only";
import Link from "next/link";
import { isDbConfigured } from "@/db";
import { currentUserId } from "@/lib/auth";
import { getDiscussion } from "@/lib/discussion-store";
import { ExplanationForm } from "./explanation-form";
import { ExplanationList } from "./explanation-list";

/**
 * The post-submit discussion for a lab, war room or decision. Explanations are fetched only
 * for members who have submitted their own attempt; everyone else sees a count and a lock.
 */
export async function DiscussionPanel({ discussionRef, options, lockedHint }: { discussionRef: string; options?: string[]; lockedHint: string }) {
  if (!isDbConfigured()) return null;
  const userId = await currentUserId();
  const d = await getDiscussion(discussionRef, userId);
  if (!d) return null;

  return (
    <section id="discussion" className="scroll-mt-24 space-y-5 border-t border-ink-100 pt-8">
      <div>
        <h2 className="text-2xl font-semibold text-ink-900">Discussion</h2>
        <p className="mt-1 text-sm text-ink-500">
          Root causes, the option people ruled out, and the trap that catches teams. Upvote reasoning that helped you.{" "}
          <Link href="/community/guidelines" className="text-brand-700 hover:underline">
            Community rules
          </Link>
        </p>
      </div>
      {d.locked ? (
        <div className="flex items-center gap-4 rounded-2xl border border-dashed border-ink-200 bg-white p-5">
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink-50 text-lg">
            🔒
          </span>
          <p className="text-sm text-ink-700">
            {d.count > 0 ? `${d.count} explanation${d.count === 1 ? " is" : "s are"} waiting. ` : ""}
            {userId ? lockedHint : "Sign in and submit your answer to join the discussion."}
          </p>
        </div>
      ) : (
        <>
          {!d.viewer.mine && <ExplanationForm discussionRef={discussionRef} options={options} />}
          <ExplanationList discussionRef={discussionRef} explanations={d.explanations} viewer={d.viewer} options={options} beginnerMarks={d.beginnerMarks} />
        </>
      )}
    </section>
  );
}
