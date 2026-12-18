import "server-only";
import { isProLevel } from "@/lib/billing-rules";
import { hasPro } from "@/lib/billing-store";
import { LEAGUE_XP } from "@/lib/engagement-rules";
import { awardLeagueXpSafely } from "@/lib/league-store";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { findSecret } from "@/lib/community-rules";
import { XP } from "@/lib/gamification";
import { bestOption, getLab } from "@/lib/lab-bank";

const { labAttempt, completion } = schema;

export const REASONING_MAX = 1000;

export class LabError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export type LabAttemptView = { choice: number; reasoning: string; correct: boolean; submittedAt: string };

export async function getLabAttempt(userId: string, slug: string): Promise<LabAttemptView | null> {
  const [a] = await getDb()
    .select()
    .from(labAttempt)
    .where(and(eq(labAttempt.userId, userId), eq(labAttempt.labSlug, slug)));
  return a ? { choice: a.choice, reasoning: a.reasoning, correct: a.correct, submittedAt: a.submittedAt.toISOString() } : null;
}

/** The member's result per lab slug, for the /labs index. */
export async function labResults(userId: string) {
  const rows = await getDb()
    .select({ slug: labAttempt.labSlug, correct: labAttempt.correct })
    .from(labAttempt)
    .where(eq(labAttempt.userId, userId));
  return new Map(rows.map((r) => [r.slug, r.correct]));
}

/** How everyone answered, by option index. Only shown to members who have submitted. */
export async function labChoiceCounts(slug: string, options: number) {
  const rows = await getDb()
    .select({ choice: labAttempt.choice, n: sql<number>`count(*)::int` })
    .from(labAttempt)
    .where(eq(labAttempt.labSlug, slug))
    .groupBy(labAttempt.choice);
  const counts = Array.from({ length: options }, () => 0);
  for (const r of rows) if (r.choice >= 0 && r.choice < options) counts[r.choice] = r.n;
  return counts;
}

/**
 * Records the member's diagnosis. The first submission is final: a repeat changes nothing.
 * Submitting records the "lab:<slug>" completion (XP) on the server.
 */
export async function submitLab(userId: string, slug: string, input: { choice?: unknown; reasoning?: unknown }) {
  const lab = getLab(slug);
  if (!lab) throw new LabError("That lab doesn't exist.", 404);
  if (isProLevel(lab.level) && !(await hasPro(userId))) throw new LabError("This lab is part of Pro. Upgrade to submit.", 402);
  const choice = input.choice;
  if (typeof choice !== "number" || !Number.isInteger(choice) || choice < 0 || choice >= lab.body.options.length)
    throw new LabError("Pick one of the options.");
  const reasoning = typeof input.reasoning === "string" ? input.reasoning.trim() : "";
  if (reasoning.length > REASONING_MAX) throw new LabError(`Keep your reasoning under ${REASONING_MAX} characters.`);
  const secret = findSecret(reasoning);
  if (secret) throw new LabError(`This looks like it contains ${secret}. Remove it before submitting.`);

  const correct = choice === bestOption(lab.body);
  const first = await getDb().transaction(async (tx) => {
    const inserted = await tx
      .insert(labAttempt)
      .values({ userId, labSlug: slug, choice, reasoning, correct })
      .onConflictDoNothing()
      .returning({ slug: labAttempt.labSlug });
    if (inserted.length)
      await tx
        .insert(completion)
        .values({ userId, activityId: `lab:${slug}`, kind: "lab", xp: XP.lab })
        .onConflictDoNothing();
    return inserted.length > 0;
  });
  if (first) await awardLeagueXpSafely(userId, `lab:${slug}`, LEAGUE_XP.lab);
  return { ok: true };
}
