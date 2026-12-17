CREATE TABLE "daily_attempt" (
	"user_id" text NOT NULL,
	"day" text NOT NULL,
	"answers" jsonb NOT NULL,
	"score" integer NOT NULL,
	"total" integer NOT NULL,
	"submitted_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "daily_attempt_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
CREATE TABLE "daily_challenge" (
	"day" text PRIMARY KEY NOT NULL,
	"questions" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "league_group" (
	"id" serial PRIMARY KEY NOT NULL,
	"week" text NOT NULL,
	"tier" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"finalized_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "league_member" (
	"user_id" text NOT NULL,
	"week" text NOT NULL,
	"group_id" integer NOT NULL,
	"tier" integer NOT NULL,
	"xp" integer DEFAULT 0 NOT NULL,
	"last_xp_at" timestamp DEFAULT now() NOT NULL,
	"final_position" integer,
	"outcome" text,
	CONSTRAINT "league_member_user_id_week_pk" PRIMARY KEY("user_id","week")
);
--> statement-breakpoint
CREATE TABLE "league_xp_event" (
	"user_id" text NOT NULL,
	"source" text NOT NULL,
	"week" text NOT NULL,
	"day" text NOT NULL,
	"xp" integer NOT NULL,
	"self_reported" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "league_xp_event_user_id_source_pk" PRIMARY KEY("user_id","source")
);
--> statement-breakpoint
CREATE TABLE "member_engagement" (
	"user_id" text PRIMARY KEY NOT NULL,
	"time_zone" text,
	"freezes" integer DEFAULT 1 NOT NULL,
	"dailies_counted" integer DEFAULT 0 NOT NULL,
	"email_reminders" text DEFAULT 'off' NOT NULL,
	"email_confirm_sent_at" timestamp,
	"last_nudge_day" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_subscription" (
	"endpoint" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "streak_freeze" (
	"user_id" text NOT NULL,
	"day" text NOT NULL,
	"used_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "streak_freeze_user_id_day_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "daily_attempt" ADD CONSTRAINT "daily_attempt_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "league_member" ADD CONSTRAINT "league_member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "league_member" ADD CONSTRAINT "league_member_group_id_league_group_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."league_group"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "league_xp_event" ADD CONSTRAINT "league_xp_event_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_engagement" ADD CONSTRAINT "member_engagement_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_subscription" ADD CONSTRAINT "push_subscription_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "streak_freeze" ADD CONSTRAINT "streak_freeze_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "league_group_week_tier_idx" ON "league_group" USING btree ("week","tier");--> statement-breakpoint
CREATE INDEX "league_member_group_idx" ON "league_member" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "league_xp_event_user_day_idx" ON "league_xp_event" USING btree ("user_id","day");--> statement-breakpoint
CREATE INDEX "push_subscription_user_idx" ON "push_subscription" USING btree ("user_id");