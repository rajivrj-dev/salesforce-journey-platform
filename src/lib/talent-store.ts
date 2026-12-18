import "server-only";
import { and, desc, eq, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { CommunityError, checkLinks, pointsByUser } from "@/lib/community-store";
import { getCatalogStrict } from "@/lib/catalog";
import { earnedBadges, rankFor, totalXp, isKnownActivity, type BadgeTone } from "@/lib/gamification";
import { levels } from "@/content/registry";
import { cleanProfile, TALENT_PAGE_SIZE, type ProfileInput } from "@/lib/talent-rules";

const { memberProfile, user, completion, repEvent, answer, post } = schema;

const emptyProfile: ProfileInput = {
  headline: "",
  bio: "",
  country: "",
  skills: [],
  certifications: [],
  yearsExperience: null,
  openToWork: false,
  workTypes: [],
  rateInr: null,
  linkedinUrl: null,
  trailheadUrl: null,
};

const pick = (p: typeof memberProfile.$inferSelect): ProfileInput => ({
  headline: p.headline,
  bio: p.bio,
  country: p.country,
  skills: p.skills,
  certifications: p.certifications,
  yearsExperience: p.yearsExperience,
  openToWork: p.openToWork,
  workTypes: p.workTypes,
  rateInr: p.rateInr,
  linkedinUrl: p.linkedinUrl,
  trailheadUrl: p.trailheadUrl,
});

export async function myProfile(userId: string): Promise<ProfileInput> {
  const [p] = await getDb().select().from(memberProfile).where(eq(memberProfile.userId, userId));
  return p ? pick(p) : emptyProfile;
}

export async function saveProfile(userId: string, input: Record<string, unknown>) {
  const r = cleanProfile(input);
  if (!r.ok) throw new CommunityError(400, r.message);
  const v = { ...r.value, updatedAt: new Date() };
  await getDb().transaction(async (tx) => {
    // Same link limit for new members as posts and answers, so profiles can't become spam pages.
    await checkLinks(tx, userId, r.value.bio);
    await tx.insert(memberProfile).values({ userId, ...v }).onConflictDoUpdate({ target: memberProfile.userId, set: v });
  });
  return r.value;
}

/** Completed activity ids per member, for ranks, exam passes and badges. */
async function doneByUser(ids: string[]) {
  const map = new Map<string, Set<string>>();
  if (!ids.length) return map;
  const cat = await getCatalogStrict();
  const rows = await getDb()
    .select({ userId: completion.userId, id: completion.activityId })
    .from(completion)
    .where(inArray(completion.userId, ids));
  for (const r of rows) {
    if (!isKnownActivity(r.id, cat)) continue;
    if (!map.has(r.userId)) map.set(r.userId, new Set());
    map.get(r.userId)!.add(r.id);
  }
  return map;
}

/** What the site itself vouches for: rank, XP and exam passes earned here. */
function verified(done: Set<string>) {
  const xp = totalXp(done);
  const examsPassed = levels.filter((l) => done.has(`exam:${l.slug}`)).map((l) => ({ number: l.number, title: l.title }));
  return { xp, rank: rankFor(xp, done).rank.name, examsPassed };
}

async function countsByUser(ids: string[]) {
  const map = new Map<string, { accepted: number; solved: number }>();
  if (!ids.length) return map;
  const rows = await getDb()
    .select({
      userId: repEvent.userId,
      accepted: sql<number>`count(*) filter (where ${repEvent.reason} = 'answer_accepted')::int`,
      solved: sql<number>`count(*) filter (where ${repEvent.reason} = 'challenge_solved')::int`,
    })
    .from(repEvent)
    .where(inArray(repEvent.userId, ids))
    .groupBy(repEvent.userId);
  for (const r of rows) map.set(r.userId, { accepted: r.accepted, solved: r.solved });
  return map;
}

export type PublicProfile = ProfileInput & {
  id: string;
  name: string;
  joinedAt: string;
  hasProfile: boolean;
  xp: number;
  rank: string;
  examsPassed: { number: number; title: string }[];
  badges: { id: string; name: string; icon: string; tone: BadgeTone }[];
  points: number;
  accepted: number;
  solved: number;
  recentAnswers: { postId: string; title: string; score: number; accepted: boolean; createdAt: string }[];
};

export async function publicProfile(userId: string): Promise<PublicProfile | null> {
  const db = getDb();
  const [u] = await db.select({ id: user.id, name: user.name, createdAt: user.createdAt }).from(user).where(eq(user.id, userId));
  if (!u) return null;
  const [[p], done, pts, counts, recent] = await Promise.all([
    db.select().from(memberProfile).where(eq(memberProfile.userId, userId)),
    doneByUser([userId]),
    pointsByUser([userId]),
    countsByUser([userId]),
    // Only public question answers: never private challenge solutions or gated discussions.
    db
      .select({ postId: post.id, title: post.title, score: answer.score, acceptedId: post.acceptedAnswerId, answerId: answer.id, createdAt: answer.createdAt })
      .from(answer)
      .innerJoin(post, eq(post.id, answer.postId))
      .where(
        and(
          eq(answer.authorId, userId),
          eq(post.kind, "question"),
          isNull(answer.deletedAt),
          isNull(post.deletedAt),
          eq(answer.hidden, false),
          eq(post.hidden, false),
        ),
      )
      .orderBy(desc(answer.score), desc(answer.createdAt))
      .limit(5),
  ]);
  const d = done.get(userId) ?? new Set<string>();
  return {
    ...(p ? pick(p) : emptyProfile),
    id: u.id,
    name: u.name,
    joinedAt: u.createdAt.toISOString(),
    hasProfile: Boolean(p),
    ...verified(d),
    badges: earnedBadges(d, await getCatalogStrict()).map(({ id, name, icon, tone }) => ({ id, name, icon, tone })),
    points: pts.get(userId) ?? 0,
    accepted: counts.get(userId)?.accepted ?? 0,
    solved: counts.get(userId)?.solved ?? 0,
    recentAnswers: recent.map((r) => ({
      postId: r.postId,
      title: r.title,
      score: r.score,
      accepted: r.acceptedId === r.answerId,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

export type TalentCard = {
  id: string;
  name: string;
  headline: string;
  country: string;
  skills: string[];
  certifications: string[];
  openToWork: boolean;
  workTypes: string[];
  rateInr: number | null;
  yearsExperience: number | null;
  rank: string;
  examsPassed: number;
  points: number;
  accepted: number;
  solved: number;
};

export type TalentQuery = { q?: string; skill?: string; cert?: string; open?: boolean; sort?: string; page?: number };

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** The talent directory: members who have filled in a profile, filtered and ranked by community points. */
export async function listTalent({ q, skill, cert, open, sort = "points", page = 1 }: TalentQuery) {
  const db = getDb();
  const where: SQL[] = [];
  if (open) where.push(eq(memberProfile.openToWork, true));
  if (skill) where.push(sql`${skill.toLowerCase().slice(0, 24)} = any(${memberProfile.skills})`);
  if (cert) where.push(sql`${cert.slice(0, 40)} = any(${memberProfile.certifications})`);
  for (const word of (q ?? "").trim().slice(0, 80).split(/\s+/).filter(Boolean).slice(0, 5)) {
    const like = `%${escapeLike(word)}%`;
    where.push(
      or(
        sql`${user.name} ilike ${like}`,
        sql`${memberProfile.headline} ilike ${like}`,
        sql`${memberProfile.country} ilike ${like}`,
        sql`array_to_string(${memberProfile.skills}, ' ') ilike ${like}`,
      )!,
    );
  }
  const points = sql<number>`coalesce((select sum(${repEvent.points}) from ${repEvent} where ${repEvent.userId} = ${memberProfile.userId}), 0)::int`;
  const cond = where.length ? and(...where) : undefined;
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ p: memberProfile, name: user.name, points })
      .from(memberProfile)
      .innerJoin(user, eq(user.id, memberProfile.userId))
      .where(cond)
      .orderBy(...(sort === "recent" ? [desc(memberProfile.updatedAt)] : [desc(points), desc(memberProfile.updatedAt)]))
      .limit(TALENT_PAGE_SIZE)
      .offset((Math.max(1, page) - 1) * TALENT_PAGE_SIZE),
    db.select({ total: sql<number>`count(*)::int` }).from(memberProfile).innerJoin(user, eq(user.id, memberProfile.userId)).where(cond),
  ]);
  const ids = rows.map((r) => r.p.userId);
  const [done, counts] = await Promise.all([doneByUser(ids), countsByUser(ids)]);
  const items: TalentCard[] = rows.map(({ p, name, points }) => {
    const v = verified(done.get(p.userId) ?? new Set());
    return {
      id: p.userId,
      name,
      headline: p.headline,
      country: p.country,
      skills: p.skills,
      certifications: p.certifications,
      openToWork: p.openToWork,
      workTypes: p.workTypes,
      rateInr: p.rateInr,
      yearsExperience: p.yearsExperience,
      rank: v.rank,
      examsPassed: v.examsPassed.length,
      points,
      accepted: counts.get(p.userId)?.accepted ?? 0,
      solved: counts.get(p.userId)?.solved ?? 0,
    };
  });
  return { items, total, pages: Math.max(1, Math.ceil(total / TALENT_PAGE_SIZE)) };
}

/** Most listed skills, for the filter chips. */
export async function topSkills(limit = 12) {
  const rows = await getDb().execute<{ skill: string }>(
    sql`select skill, count(*)::int as n from ${memberProfile}, unnest(${memberProfile.skills}) as skill group by skill order by n desc, skill asc limit ${limit}`,
  );
  return rows.rows.map((r) => r.skill);
}
