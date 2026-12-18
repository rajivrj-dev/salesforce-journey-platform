import "server-only";
import { isProActivity } from "@/lib/billing-rules";
import { hasPro } from "@/lib/billing-store";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { ExplanationFields, ReviewFields } from "@/db/schema";
import type { Catalog } from "@/lib/catalog-data";
import { getCohort } from "@/lib/collab-rules";
import { isAdmin } from "@/lib/admin";
import { checkBody } from "@/lib/community-rules";
import {
  checkLinks,
  CommunityError,
  fail,
  lock,
  memberPoints,
  must,
  newId,
  noExamCopy,
  pointsByUser,
  underDailyLimit,
  type Author,
  type CommentView,
} from "@/lib/community-store";
import { canJoinDiscussion } from "@/lib/discussion-access";
import { getCatalog } from "@/lib/catalog";
import { EXPLANATION_LIMITS, explanationMarkdown, parseRef, TOP_COUNT, TOP_MIN_SCORE, trapTags, type TrapTag } from "@/lib/discussion-rules";
import { getLab } from "@/lib/lab-bank";

const { post, answer, comment, vote, user, discussionUnlock, repEvent, reviewRequest, cohortMember } = schema;

/** The site-owned author of every discussion post (created by migration 0004). */
const SYSTEM_USER = "system";

export { CommunityError as DiscussionError };

export type ReviewView = {
  id: string;
  fields: ReviewFields;
  helpful: boolean;
  mine: boolean;
  hidden: boolean;
  createdAt: string;
  author: Author;
};

export type ExplanationView = {
  id: string;
  reviews: ReviewView[];
  beginnerMarks: number;
  markedByMe: boolean;
  /** Cohort the author asked to review it, if any. */
  reviewCohort: string | null;
  fields: ExplanationFields;
  score: number;
  myVote: number;
  mine: boolean;
  hidden: boolean;
  top: boolean;
  createdAt: string;
  updatedAt: string;
  author: Author;
  comments: CommentView[];
};

export type DiscussionView =
  | { locked: true; count: number }
  | {
      locked: false;
      ref: string;
      postId: string | null;
      explanations: ExplanationView[];
      /** Foundation labs allow "clear for beginners" marks. */
      beginnerMarks: boolean;
      viewer: { id: string; isAdmin: boolean; points: number; mine: ExplanationView | null; cohorts: { slug: string; name: string }[] };
    };

async function discussionPost(ref: string) {
  const [p] = await getDb()
    .select()
    .from(post)
    .where(and(eq(post.ref, ref), eq(post.kind, "discussion"), isNull(post.deletedAt)));
  return p ?? null;
}

/**
 * The discussion on one lab, war room or decision. Before the viewer has submitted their own
 * attempt it returns only how many explanations are waiting, never their content.
 */
export async function getDiscussion(ref: string, viewerId: string | null): Promise<DiscussionView | null> {
  const cat = await getCatalog();
  if (!parseRef(ref, cat)) return null;
  const db = getDb();
  const p = await discussionPost(ref);
  if (!viewerId || !(await canJoinDiscussion(viewerId, ref))) {
    const count = p
      ? ((await db.select({ n: sql<number>`count(*)::int` }).from(answer).where(and(eq(answer.postId, p.id), isNull(answer.deletedAt), eq(answer.hidden, false))))[0]?.n ?? 0)
      : 0;
    return { locked: true, count };
  }
  const admin = await isAdmin(viewerId);
  const target = parseRef(ref, cat)!;
  const beginnerMarks = target.kind === "lab" && cat.labs.find((l) => l.slug === target.slug)?.track === "foundation";
  const cohorts = (await db.select({ slug: cohortMember.cohortSlug }).from(cohortMember).where(eq(cohortMember.userId, viewerId)))
    .map((c) => getCohort(c.slug))
    .filter((c) => c !== undefined)
    .map((c) => ({ slug: c.slug, name: c.name }));
  if (!p)
    return {
      locked: false,
      ref,
      postId: null,
      explanations: [],
      beginnerMarks,
      viewer: { id: viewerId, isAdmin: admin, points: await memberPoints(viewerId), mine: null, cohorts },
    };

  const rows = await db
    .select({ a: answer, name: user.name, image: user.image })
    .from(answer)
    .innerJoin(user, eq(user.id, answer.authorId))
    .where(and(eq(answer.postId, p.id), isNull(answer.deletedAt)))
    .orderBy(desc(answer.score), asc(answer.createdAt));
  const visible = rows.filter((r) => r.a.fields && (!r.a.hidden || admin || r.a.authorId === viewerId));
  const ids = visible.map((r) => r.a.id);

  const [commentRows, votes, marks, requests] = await Promise.all([
    ids.length
      ? db
          .select({ c: comment, name: user.name, image: user.image })
          .from(comment)
          .innerJoin(user, eq(user.id, comment.authorId))
          .where(and(isNull(comment.deletedAt), eq(comment.targetType, "answer"), inArray(comment.targetId, ids)))
          .orderBy(asc(comment.createdAt))
      : [],
    ids.length
      ? db
          .select({ targetId: vote.targetId, value: vote.value })
          .from(vote)
          .where(and(eq(vote.userId, viewerId), eq(vote.targetType, "answer"), inArray(vote.targetId, ids)))
      : [],
    ids.length
      ? db
          .select({ refId: repEvent.refId, actorId: repEvent.actorId })
          .from(repEvent)
          .where(and(eq(repEvent.reason, "beginner_clear"), inArray(repEvent.refId, ids)))
      : [],
    ids.length ? db.select({ answerId: reviewRequest.answerId, cohort: reviewRequest.cohortSlug }).from(reviewRequest).where(inArray(reviewRequest.answerId, ids)) : [],
  ]);
  const requested = new Map(requests.map((r) => [r.answerId, r.cohort]));
  const myVote = new Map(votes.map((v) => [v.targetId, v.value]));
  const pts = await pointsByUser([viewerId, ...visible.map((r) => r.a.authorId), ...commentRows.map((r) => r.c.authorId)]);
  const author = (id: string, name: string, image: string | null): Author => ({ id, name, image, points: pts.get(id) ?? 0 });
  const topIds = new Set(
    visible
      .filter((r) => !r.a.hidden && r.a.score >= TOP_MIN_SCORE)
      .slice(0, TOP_COUNT)
      .map((r) => r.a.id),
  );

  const explanations: ExplanationView[] = visible.map((r) => ({
    id: r.a.id,
    fields: r.a.fields!,
    score: r.a.score,
    myVote: myVote.get(r.a.id) ?? 0,
    mine: r.a.authorId === viewerId,
    hidden: r.a.hidden,
    top: topIds.has(r.a.id),
    createdAt: r.a.createdAt.toISOString(),
    updatedAt: r.a.updatedAt.toISOString(),
    author: author(r.a.authorId, r.name, r.image),
    reviews: commentRows
      .filter((c) => c.c.kind === "review" && c.c.review && c.c.targetId === r.a.id && (!c.c.hidden || admin || c.c.authorId === viewerId))
      .map((c) => ({
        id: c.c.id,
        fields: c.c.review!,
        helpful: c.c.helpful,
        mine: c.c.authorId === viewerId,
        hidden: c.c.hidden,
        createdAt: c.c.createdAt.toISOString(),
        author: author(c.c.authorId, c.name, c.image),
      })),
    beginnerMarks: marks.filter((m) => m.refId === r.a.id).length,
    markedByMe: marks.some((m) => m.refId === r.a.id && m.actorId === viewerId),
    reviewCohort: requested.get(r.a.id) ?? null,
    comments: commentRows
      .filter((c) => c.c.kind === "comment" && c.c.targetId === r.a.id && (!c.c.hidden || admin || c.c.authorId === viewerId))
      .map((c) => ({
        id: c.c.id,
        body: c.c.body,
        createdAt: c.c.createdAt.toISOString(),
        author: author(c.c.authorId, c.name, c.image),
        mine: c.c.authorId === viewerId,
        hidden: c.c.hidden,
      })),
  }));
  return {
    locked: false,
    ref,
    postId: p.id,
    explanations,
    beginnerMarks,
    viewer: { id: viewerId, isAdmin: admin, points: pts.get(viewerId) ?? 0, mine: explanations.find((e) => e.mine) ?? null, cohorts },
  };
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max + 1) : "");

/** Checks and normalises the structured fields. Lab explanations must name one of the lab's own options. */
export function cleanFields(ref: string, input: Record<string, unknown>, cat: Catalog): ExplanationFields {
  const L = EXPLANATION_LIMITS;
  const ruled = (input.ruledOut && typeof input.ruledOut === "object" ? input.ruledOut : {}) as Record<string, unknown>;
  const f: ExplanationFields = {
    rootCause: text(input.rootCause, L.rootCause.max),
    ruledOut: { option: text(ruled.option, L.option).replace(/\s+/g, " "), why: text(ruled.why, L.why.max) },
    trap: trapTags.some((t) => t.id === input.trap) ? (input.trap as TrapTag) : "other",
    trapNote: text(input.trapNote, L.trapNote),
  };
  if (f.rootCause.length < L.rootCause.min || f.rootCause.length > L.rootCause.max)
    fail(400, `Explain the root cause in ${L.rootCause.min} to ${L.rootCause.max} characters.`);
  if (f.ruledOut.why.length < L.why.min || f.ruledOut.why.length > L.why.max)
    fail(400, `Say why you ruled out the closest option in ${L.why.min} to ${L.why.max} characters.`);
  if (f.ruledOut.option.length > L.option) fail(400, "Name the option you ruled out more briefly.");
  if (f.trapNote.length > L.trapNote) fail(400, `Keep the caveat note under ${L.trapNote} characters.`);
  const target = parseRef(ref, cat)!;
  if (target.kind === "lab" && f.ruledOut.option) {
    const labels = getLab(target.slug)?.body.options.map((o) => o.label) ?? [];
    if (!labels.includes(f.ruledOut.option)) fail(400, "Pick the option you ruled out from the list.");
  }
  return f;
}

/** Writes or updates the member's one explanation on a discussion, creating the discussion if needed. */
export async function saveExplanation(userId: string, ref: unknown, input: Record<string, unknown>) {
  const cat = await getCatalog();
  const target = parseRef(ref, cat);
  if (!target) fail(404, "That discussion doesn't exist.");
  const r = ref as string;
  if (!(await canJoinDiscussion(userId, r))) fail(403, "Submit your own answer first. The discussion opens after that.");
  const fields = cleanFields(r, input, cat);
  const body = explanationMarkdown(fields);
  must(checkBody(body));
  await noExamCopy(body);

  return getDb().transaction(async (tx) => {
    await lock(tx, `discussion:${r}`);
    let [p] = await tx.select().from(post).where(eq(post.ref, r));
    if (p?.deletedAt) fail(409, "This discussion was closed by a moderator.");
    if (p?.hidden) fail(409, "This discussion is under review.");
    if (!p) {
      [p] = await tx
        .insert(post)
        .values({ id: newId(), kind: "discussion", ref: r, authorId: SYSTEM_USER, title: target!.title, body: `Discussion: ${target!.title}` })
        .returning();
    }
    await lock(tx, `discussion:${r}:${userId}`);
    const [mine] = await tx
      .select({ id: answer.id })
      .from(answer)
      .where(and(eq(answer.postId, p.id), eq(answer.authorId, userId), isNull(answer.deletedAt)));
    await checkLinks(tx, userId, body);
    if (mine) {
      await tx.update(answer).set({ body, fields, updatedAt: new Date() }).where(eq(answer.id, mine.id));
      return { id: mine.id, created: false };
    }
    await underDailyLimit(tx, userId, "answer");
    const id = newId();
    await tx.insert(answer).values({ id, postId: p.id, authorId: userId, body, fields });
    await tx
      .update(post)
      .set({ answerCount: sql`${post.answerCount} + 1`, lastActivityAt: new Date() })
      .where(eq(post.id, p.id));
    return { id, created: true };
  });
}

/** Records a war room or decision pick, which opens its discussion. The first pick is kept. */
export async function unlockDiscussion(userId: string, ref: unknown, choice: unknown) {
  const cat = await getCatalog();
  const target = parseRef(ref, cat);
  if (!target || target.kind === "lab") fail(404, "That discussion doesn't exist.");
  if (isProActivity(ref as string, cat) && !(await hasPro(userId))) fail(402, "This is part of Pro. Upgrade to join the discussion.");
  if (typeof choice !== "number" || !Number.isInteger(choice) || choice < 0 || choice > 9) fail(400, "Pick one of the options.");
  await getDb()
    .insert(discussionUnlock)
    .values({ userId, ref: ref as string, choice: choice as number })
    .onConflictDoNothing();
  return { ok: true };
}
