import { pgTable, text, timestamp, boolean, integer, bigint, primaryKey, index, jsonb, serial, uniqueIndex } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/* Better Auth core tables (user, session, account, verification). */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* Better Auth rate limits, kept in Postgres so every serverless instance shares one count. */

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* Learning progress: one row per finished activity ("module:crm-basics", "war-room:..."). */

export const completion = pgTable(
  "completion",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    activityId: text("activity_id").notNull(),
    kind: text("kind").notNull(),
    xp: integer("xp").notNull(),
    completedAt: timestamp("completed_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.activityId] }), index("completion_user_idx").on(t.userId)],
);

/* Level exams: one row per attempt. Questions and choice order are fixed at start; grading is server-side. */

export type AttemptQuestion = { id: string; /** Original choice indexes in the order shown. */ order: number[] };

export const examAttempt = pgTable(
  "exam_attempt",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    level: text("level").notNull(),
    questions: jsonb("questions").$type<AttemptQuestion[]>().notNull(),
    /** Shown-order choice index per question, null when skipped. */
    answers: jsonb("answers").$type<(number | null)[]>(),
    score: integer("score"),
    total: integer("total").notNull(),
    passPct: integer("pass_pct").notNull(),
    passed: boolean("passed"),
    /** True when submitted after the time limit (counted as a fail). */
    late: boolean("late").notNull().default(false),
    startedAt: timestamp("started_at").notNull().defaultNow(),
    expiresAt: timestamp("expires_at").notNull(),
    submittedAt: timestamp("submitted_at"),
  },
  (t) => [index("exam_attempt_user_level_idx").on(t.userId, t.level)],
);

/* Scenario Labs: one row per member per lab. The first submission is the one that counts. */

export const labAttempt = pgTable(
  "lab_attempt",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    labSlug: text("lab_slug").notNull(),
    /** Option index as written in the lab body. */
    choice: integer("choice").notNull(),
    reasoning: text("reasoning").notNull().default(""),
    correct: boolean("correct").notNull(),
    submittedAt: timestamp("submitted_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.labSlug] }), index("lab_attempt_lab_idx").on(t.labSlug)],
);

/** War room and decision picks that unlock their discussion (labs use lab_attempt). */
export const discussionUnlock = pgTable(
  "discussion_unlock",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    ref: text("ref").notNull(),
    choice: integer("choice").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.ref] })],
);

/* ---------- Community: questions, challenges, answers, comments, votes, points ---------- */

const userRef = () => text("user_id").notNull().references(() => user.id, { onDelete: "cascade" });

/** Structured parts of a discussion explanation (answer.fields). */
export type ExplanationFields = {
  rootCause: string;
  ruledOut: { option: string; why: string };
  trap: "bulk-scale" | "sharing-permissions" | "agent-guardrails" | "edge-cases" | "other";
  trapNote: string;
};

/**
 * A question someone needs help with, an official challenge (written by admins, solved for points),
 * or a discussion: the post-submit thread on one lab, war room or decision (see `ref`).
 */
export const post = pgTable(
  "post",
  {
    id: text("id").primaryKey(),
    kind: text("kind").$type<"question" | "challenge" | "discussion">().notNull(),
    /** Discussions only: what it is about, e.g. "lab:ai-erp-flow-retry" or "war-room:customers-charged-twice". */
    ref: text("ref").unique(),
    authorId: userRef(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    tags: text("tags").array().notNull().default([]),
    /** question: open | solved. challenge: open | closed (closed shows every solution). */
    status: text("status").$type<"open" | "solved" | "closed">().notNull().default("open"),
    difficulty: text("difficulty").$type<"easy" | "medium" | "hard" | "expert">(),
    points: integer("points"),
    acceptedAnswerId: text("accepted_answer_id"),
    score: integer("score").notNull().default(0),
    answerCount: integer("answer_count").notNull().default(0),
    /** Hidden by member flags until an admin reviews it. */
    hidden: boolean("hidden").notNull().default(false),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    lastActivityAt: timestamp("last_activity_at").notNull().defaultNow(),
  },
  (t) => [
    index("post_kind_activity_idx").on(t.kind, t.lastActivityAt),
    index("post_author_idx").on(t.authorId, t.createdAt),
  ],
);

/** An answer to a question, or a solution to a challenge (one per member per challenge). */
export const answer = pgTable(
  "answer",
  {
    id: text("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => post.id, { onDelete: "cascade" }),
    authorId: userRef(),
    body: text("body").notNull(),
    score: integer("score").notNull().default(0),
    /** Challenge solutions only: approved by an admin, which awards the challenge's points. */
    approved: boolean("approved").notNull().default(false),
    /** Discussion explanations only: the structured fields the body is rendered from. */
    fields: jsonb("fields").$type<ExplanationFields>(),
    hidden: boolean("hidden").notNull().default(false),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("answer_post_idx").on(t.postId), index("answer_author_idx").on(t.authorId, t.createdAt)],
);

export type CommunityTarget = "post" | "answer" | "comment" | "gig";

/** Structured parts of a peer review on a discussion explanation (comment.review). */
export type ReviewFields = { strengths: string; risk: string; suggestion: string };

export const comment = pgTable(
  "comment",
  {
    id: text("id").primaryKey(),
    targetType: text("target_type").$type<"post" | "answer">().notNull(),
    targetId: text("target_id").notNull(),
    authorId: userRef(),
    body: text("body").notNull(),
    /** "review": a structured peer review on a discussion explanation, rendered into body as well. */
    kind: text("kind").$type<"comment" | "review">().notNull().default("comment"),
    review: jsonb("review").$type<ReviewFields>(),
    /** Reviews only: the explanation's author marked it helpful (earns the reviewer points). */
    helpful: boolean("helpful").notNull().default(false),
    hidden: boolean("hidden").notNull().default(false),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("comment_target_idx").on(t.targetType, t.targetId), index("comment_author_idx").on(t.authorId, t.createdAt)],
);

export const vote = pgTable(
  "vote",
  {
    userId: userRef(),
    targetType: text("target_type").$type<"post" | "answer">().notNull(),
    targetId: text("target_id").notNull(),
    value: integer("value").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.targetType, t.targetId] }), index("vote_user_idx").on(t.userId, t.createdAt)],
);

/**
 * Community points ledger. A member's points are the sum of their rows, so undoing
 * a vote or removing a post deletes exactly the rows it created.
 */
export const repEvent = pgTable(
  "rep_event",
  {
    id: serial("id").primaryKey(),
    userId: userRef(),
    reason: text("reason").notNull(),
    /** The post or answer that earned it. */
    refId: text("ref_id").notNull(),
    /** Who caused it (the voter); "" for system awards. */
    actorId: text("actor_id").notNull().default(""),
    points: integer("points").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("rep_event_once_idx").on(t.userId, t.reason, t.refId, t.actorId),
    index("rep_event_user_idx").on(t.userId, t.createdAt),
    index("rep_event_ref_idx").on(t.refId),
  ],
);

/* ---------- Cohorts and peer reviews (official cohorts are defined in src/lib/collab-rules.ts) ---------- */

export const cohortMember = pgTable(
  "cohort_member",
  {
    cohortSlug: text("cohort_slug").notNull(),
    userId: userRef(),
    joinedAt: timestamp("joined_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.cohortSlug, t.userId] }), index("cohort_member_user_idx").on(t.userId)],
);

/** An explanation its author asked a cohort to review. One open request per explanation. */
export const reviewRequest = pgTable(
  "review_request",
  {
    answerId: text("answer_id")
      .primaryKey()
      .references(() => answer.id, { onDelete: "cascade" }),
    cohortSlug: text("cohort_slug").notNull(),
    userId: userRef(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("review_request_cohort_idx").on(t.cohortSlug, t.createdAt)],
);

export const report = pgTable(
  "report",
  {
    reporterId: userRef(),
    targetType: text("target_type").$type<CommunityTarget>().notNull(),
    targetId: text("target_id").notNull(),
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at"),
  },
  (t) => [primaryKey({ columns: [t.reporterId, t.targetType, t.targetId] }), index("report_target_idx").on(t.targetType, t.targetId)],
);

/* ---------- Question bank: practice and exam questions, managed from /admin/questions ---------- */

export type QuestionChoiceRow = { label: string; correct: boolean; explanation: string };

/**
 * Every scenario and exam question. Seeded once from src/content/question-bank/*.ts (same ids);
 * after that the database is the source of truth. Ids are stored in exam attempts: never rename,
 * reuse or delete a row. Retire it instead. Exam rows (kind "exam") are read only on the server.
 */
export const question = pgTable(
  "question",
  {
    id: text("id").primaryKey(),
    /** Bank id from src/lib/question-banks.ts, e.g. "admin-beginner" or "exam-admin". Fixed once created. */
    bank: text("bank").notNull(),
    /** "practice" (answers shown on /scenarios) or "exam" (server-only). Follows the bank. */
    kind: text("kind").notNull(),
    /** "draft" (hidden), "published" (live) or "retired" (hidden, kept for old attempts). */
    status: text("status").notNull().default("draft"),
    /** "seed" (from the code files), "admin" (written by hand) or "ai" (generated, then reviewed). */
    source: text("source").notNull(),
    level: text("level").notNull(),
    difficulty: text("difficulty").notNull(),
    topics: jsonb("topics").$type<string[]>().notNull(),
    title: text("title").notNull(),
    scenario: text("scenario").notNull(),
    code: jsonb("code").$type<{ lang: string; source: string } | null>(),
    prompt: text("prompt").notNull(),
    choices: jsonb("choices").$type<QuestionChoiceRow[]>().notNull(),
    takeaway: text("takeaway").notNull(),
    minutes: integer("minutes"),
    /** Display order inside the bank. */
    sort: integer("sort").notNull().default(0),
    /** For generated questions: the model and the brief it was given. */
    note: text("note"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    publishedAt: timestamp("published_at"),
  },
  (t) => [index("question_bank_status_idx").on(t.bank, t.status), index("question_kind_level_idx").on(t.kind, t.level, t.status)],
);

/* ---------- Talent: public member profiles (what businesses see when hiring) ---------- */

export const memberProfile = pgTable(
  "member_profile",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    headline: text("headline").notNull().default(""),
    bio: text("bio").notNull().default(""),
    country: text("country").notNull().default(""),
    skills: text("skills").array().notNull().default([]),
    /** Self-reported Salesforce certifications (ids from src/lib/talent-rules.ts). */
    certifications: text("certifications").array().notNull().default([]),
    yearsExperience: integer("years_experience"),
    openToWork: boolean("open_to_work").notNull().default(false),
    /** freelance | contract | full-time | mentoring */
    workTypes: text("work_types").array().notNull().default([]),
    /** Optional hourly rate in INR, shown to businesses as a guide. */
    rateInr: integer("rate_inr"),
    linkedinUrl: text("linkedin_url"),
    trailheadUrl: text("trailhead_url"),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("member_profile_open_idx").on(t.openToWork, t.updatedAt)],
);

/* ---------- Gigs: paid work businesses post, proposals from members, and a private message thread per proposal ---------- */

export const gig = pgTable(
  "gig",
  {
    id: text("id").primaryKey(),
    ownerId: userRef(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    skills: text("skills").array().notNull().default([]),
    size: text("size").$type<"small" | "medium" | "large">().notNull(),
    budgetType: text("budget_type").$type<"fixed" | "hourly">().notNull(),
    /** INR. */
    budgetMin: integer("budget_min").notNull(),
    budgetMax: integer("budget_max").notNull(),
    location: text("location").notNull().default("Remote"),
    status: text("status").$type<"open" | "closed">().notNull().default("open"),
    proposalCount: integer("proposal_count").notNull().default(0),
    hidden: boolean("hidden").notNull().default(false),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("gig_status_created_idx").on(t.status, t.createdAt), index("gig_owner_idx").on(t.ownerId, t.createdAt)],
);

export const proposal = pgTable(
  "proposal",
  {
    id: text("id").primaryKey(),
    gigId: text("gig_id")
      .notNull()
      .references(() => gig.id, { onDelete: "cascade" }),
    userId: userRef(),
    note: text("note").notNull(),
    /** INR, in the gig's budget type (total for fixed, per hour for hourly). */
    price: integer("price").notNull(),
    timeline: text("timeline").notNull().default(""),
    status: text("status").$type<"sent" | "shortlisted" | "declined" | "hired" | "withdrawn">().notNull().default("sent"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("proposal_once_idx").on(t.gigId, t.userId), index("proposal_user_idx").on(t.userId, t.createdAt)],
);

/** Private messages between a gig's owner and one applicant, on that applicant's proposal. */
export const gigMessage = pgTable(
  "gig_message",
  {
    id: text("id").primaryKey(),
    proposalId: text("proposal_id")
      .notNull()
      .references(() => proposal.id, { onDelete: "cascade" }),
    senderId: userRef(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    readAt: timestamp("read_at"),
  },
  (t) => [index("gig_message_proposal_idx").on(t.proposalId, t.createdAt), index("gig_message_sender_idx").on(t.senderId, t.createdAt)],
);

/* ---------- Daily challenge, streak freezes, weekly leagues, reminders ---------- */

/** One row per member per UTC day: the day's challenge, graded on the server. The first submit is final. */
export const dailyAttempt = pgTable(
  "daily_attempt",
  {
    userId: userRef(),
    /** UTC day, "YYYY-MM-DD". */
    day: text("day").notNull(),
    /** Shown-order choice index per question, null when skipped. */
    answers: jsonb("answers").$type<(number | null)[]>().notNull(),
    score: integer("score").notNull(),
    total: integer("total").notNull(),
    submittedAt: timestamp("submitted_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** Per-member engagement settings and state. */
export const memberEngagement = pgTable("member_engagement", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  /** IANA zone from the browser, so streak days and reminder times are the member's own. */
  timeZone: text("time_zone"),
  /** Streak freezes held now. */
  freezes: integer("freezes").notNull().default(1),
  /** Daily challenges counted towards freezes so far. */
  dailiesCounted: integer("dailies_counted").notNull().default(0),
  /** "off" | "pending" (confirmation email sent) | "on". */
  emailReminders: text("email_reminders").notNull().default("off"),
  emailConfirmSentAt: timestamp("email_confirm_sent_at"),
  /** Local day of the last reminder sent, so there is at most one a day. */
  lastNudgeDay: text("last_nudge_day"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** A missed local day that a streak freeze covered. */
export const streakFreeze = pgTable(
  "streak_freeze",
  {
    userId: userRef(),
    day: text("day").notNull(),
    usedAt: timestamp("used_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** Browser push subscriptions (Web Push). */
export const pushSubscription = pgTable(
  "push_subscription",
  {
    endpoint: text("endpoint").primaryKey(),
    userId: userRef(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("push_subscription_user_idx").on(t.userId)],
);

/** A league group: up to 30 members of one tier for one week (Monday, UTC). */
export const leagueGroup = pgTable(
  "league_group",
  {
    id: serial("id").primaryKey(),
    week: text("week").notNull(),
    tier: integer("tier").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    finalizedAt: timestamp("finalized_at"),
  },
  (t) => [index("league_group_week_tier_idx").on(t.week, t.tier)],
);

/** A member's place in one week's league. Joined with their first league XP of the week. */
export const leagueMember = pgTable(
  "league_member",
  {
    userId: userRef(),
    week: text("week").notNull(),
    groupId: integer("group_id")
      .notNull()
      .references(() => leagueGroup.id, { onDelete: "cascade" }),
    tier: integer("tier").notNull(),
    xp: integer("xp").notNull().default(0),
    /** Ties go to whoever got there first. */
    lastXpAt: timestamp("last_xp_at").notNull().defaultNow(),
    /** Set when the week is finalized. */
    finalPosition: integer("final_position"),
    /** "promoted" | "relegated" | "stayed", set when the week is finalized. */
    outcome: text("outcome"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.week] }), index("league_member_group_idx").on(t.groupId)],
);

/** League XP ledger: one row per source per member, ever, so undoing and redoing a lesson earns nothing. */
export const leagueXpEvent = pgTable(
  "league_xp_event",
  {
    userId: userRef(),
    /** "daily:2026-12-17", "module:crm-basics", "exam:admin"... */
    source: text("source").notNull(),
    week: text("week").notNull(),
    /** UTC day, for the self-reported daily cap. */
    day: text("day").notNull(),
    xp: integer("xp").notNull(),
    selfReported: boolean("self_reported").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.source] }), index("league_xp_event_user_day_idx").on(t.userId, t.day)],
);

/** The day's challenge, fixed on first use so every member gets the same questions in the same order. */
export const dailyChallenge = pgTable("daily_challenge", {
  /** UTC day, "YYYY-MM-DD". */
  day: text("day").primaryKey(),
  questions: jsonb("questions").$type<AttemptQuestion[]>().notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/*
 * Proctoring: one session per proctored attempt (kind "exam" now; rare-badge challenges later),
 * plus a log of what the browser reported. Strikes end the attempt; flags send it to admin review.
 */

export const proctorSession = pgTable(
  "proctor_session",
  {
    /** "<kind>:<refId>", e.g. "exam:<attempt id>". */
    id: text("id").primaryKey(),
    kind: text("kind").$type<"exam" | "gauntlet">().notNull(),
    refId: text("ref_id").notNull(),
    userId: userRef(),
    status: text("status").$type<"active" | "clean" | "flagged" | "terminated">().notNull().default("active"),
    strikes: integer("strikes").notNull().default(0),
    /** Suspicious events that don't end the attempt but need a human look. */
    flags: integer("flags").notNull().default(0),
    heartbeats: integer("heartbeats").notNull().default(0),
    events: integer("events").notNull().default(0),
    lastStrike: text("last_strike"),
    lastStrikeAt: timestamp("last_strike_at"),
    startedAt: timestamp("started_at").notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at").notNull().defaultNow(),
    endedAt: timestamp("ended_at"),
    endReason: text("end_reason"),
    review: text("review").$type<"cleared" | "voided" | "excused">(),
    reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at"),
    reviewNote: text("review_note"),
  },
  (t) => [
    uniqueIndex("proctor_session_ref_idx").on(t.kind, t.refId),
    index("proctor_session_status_idx").on(t.status, t.startedAt),
    index("proctor_session_user_idx").on(t.userId, t.startedAt),
  ],
);

export const proctorEvent = pgTable(
  "proctor_event",
  {
    id: serial("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => proctorSession.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    /** "strike" | "flag" | "info" at the time it was recorded. */
    severity: text("severity").notNull(),
    detail: jsonb("detail").$type<Record<string, string | number | boolean>>(),
    at: timestamp("at").notNull().defaultNow(),
  },
  (t) => [index("proctor_event_session_idx").on(t.sessionId, t.at)],
);

/* The Gauntlet: elite multi-stage trials (src/lib/gauntlet-store.ts). One row per attempt; graded stage by stage on the server. */

export type GauntletStageResponse = {
  stageId: string;
  /** Per item id: the learner's picks as SHOWN option indexes (order items: the full shown-index sequence). */
  picks: Record<string, number[]>;
  score: number;
  max: number;
  late: boolean;
  submittedAt: string;
};

export const gauntletAttempt = pgTable(
  "gauntlet_attempt",
  {
    id: text("id").primaryKey(),
    userId: userRef(),
    trial: text("trial").notNull(),
    status: text("status").$type<"open" | "passed" | "failed">().notNull().default("open"),
    /** Stage ids served so far, in order; the last one is current while the attempt is open. */
    path: jsonb("path").$type<string[]>().notNull().default([]),
    /** Per item id: original option indexes in the order shown. Fixed when the stage is served. */
    orders: jsonb("orders").$type<Record<string, number[]>>().notNull().default({}),
    responses: jsonb("responses").$type<GauntletStageResponse[]>().notNull().default([]),
    score: integer("score").notNull().default(0),
    /** The trial's best possible score when the attempt started. */
    maxScore: integer("max_score").notNull(),
    /** A critical call was made: fails the attempt whatever the score. */
    fatal: boolean("fatal").notNull().default(false),
    /** A stage ran out of time. */
    late: boolean("late").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    /** When the proctored session began (null = rules screen only, no content shown yet). */
    begunAt: timestamp("begun_at"),
    stageStartedAt: timestamp("stage_started_at"),
    stageDeadline: timestamp("stage_deadline"),
    finishedAt: timestamp("finished_at"),
  },
  (t) => [index("gauntlet_attempt_user_idx").on(t.userId, t.trial), index("gauntlet_attempt_trial_idx").on(t.trial, t.status, t.finishedAt)],
);

/*
 * Billing (Razorpay). Pro comes from a subscription whose paid period hasn't ended,
 * from the founding-member grace, or from ADMIN_EMAILS. Certificates are one-off orders.
 */

/** Small key/value settings the app sets once, e.g. "pro_launch_at" (when billing first went live). */
export const appSetting = pgTable("app_setting", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const subscription = pgTable(
  "subscription",
  {
    /** Razorpay subscription id (sub_...). */
    id: text("id").primaryKey(),
    userId: userRef(),
    plan: text("plan").$type<"monthly" | "yearly">().notNull(),
    /** Razorpay's status: created, authenticated, active, pending, halted, cancelled, completed, expired, paused. */
    status: text("status").notNull(),
    /** End of the last paid billing period. Pro lasts until then (plus a short renewal grace). */
    paidUntil: timestamp("paid_until"),
    /** The member asked to stop renewing; access continues until paidUntil. */
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("subscription_user_idx").on(t.userId, t.paidUntil)],
);

export const certificate = pgTable(
  "certificate",
  {
    /** Public id printed on the certificate and used in its verify link. */
    id: text("id").primaryKey(),
    userId: userRef(),
    level: text("level").notNull(),
    /** The proctored pass it certifies. If an admin voids that pass, the certificate shows as revoked. */
    attemptId: text("attempt_id").notNull(),
    /** refund_due: paid, but the member already held this level's certificate (paid twice). */
    status: text("status").$type<"pending" | "issued" | "refund_due">().notNull().default("pending"),
    /** Razorpay order (order_...) and, once paid, payment (pay_...). */
    orderId: text("order_id").notNull().unique(),
    paymentId: text("payment_id"),
    amountPaise: integer("amount_paise").notNull(),
    /** Snapshot at issue, so a later name change doesn't rewrite a credential. */
    nameOnCertificate: text("name_on_certificate"),
    scorePct: integer("score_pct"),
    passedAt: timestamp("passed_at"),
    issuedAt: timestamp("issued_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("certificate_user_idx").on(t.userId, t.level),
    // One issued certificate per member per level, even if two payments race.
    uniqueIndex("certificate_issued_idx").on(t.userId, t.level).where(sql`status = 'issued'`),
  ],
);

/** Razorpay webhook events already handled (Razorpay may deliver one more than once). */
export const billingEvent = pgTable("billing_event", {
  id: text("id").primaryKey(),
  event: text("event").notNull(),
  receivedAt: timestamp("received_at").notNull().defaultNow(),
});

/* ---------- Content library (incidents, errors, release notes), edited from /admin/content ---------- */

/**
 * One row per published piece of library content. Seeded once from src/content/seed/library.json
 * (scripts/migrate.mjs); after that the database is the source of truth.
 */
export const contentEntry = pgTable(
  "content_entry",
  {
    /** "incident", "error", "release", "deadline", "highlight" or "cert-update". */
    kind: text("kind").notNull(),
    /** URL slug, unique per kind. Stored in completions for incidents: never rename or reuse. */
    slug: text("slug").notNull(),
    /** "draft" (hidden), "published" (live) or "retired" (hidden). */
    status: text("status").notNull().default("draft"),
    /** "seed", "admin" or "ai" (written by the daily job or the generator). */
    source: text("source").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    /** Kind-specific fields, checked by src/lib/content-kinds.ts. */
    meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default({}),
    /** MDX body for incidents and errors, rendered with a restricted component set. */
    body: text("body").notNull().default(""),
    sort: integer("sort").notNull().default(0),
    /** For generated entries: the model and the brief it was given. */
    note: text("note"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    publishedAt: timestamp("published_at"),
  },
  (t) => [primaryKey({ columns: [t.kind, t.slug] }), index("content_entry_kind_status_idx").on(t.kind, t.status)],
);
