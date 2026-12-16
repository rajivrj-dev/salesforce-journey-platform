import { pgTable, text, timestamp, boolean, integer, primaryKey, index, jsonb } from "drizzle-orm/pg-core";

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
