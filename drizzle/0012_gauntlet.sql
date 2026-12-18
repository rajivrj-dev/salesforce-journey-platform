CREATE TABLE "gauntlet_attempt" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"trial" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"path" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"orders" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"responses" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"max_score" integer NOT NULL,
	"fatal" boolean DEFAULT false NOT NULL,
	"late" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"begun_at" timestamp,
	"stage_started_at" timestamp,
	"stage_deadline" timestamp,
	"finished_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "gauntlet_attempt" ADD CONSTRAINT "gauntlet_attempt_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "gauntlet_attempt_user_idx" ON "gauntlet_attempt" USING btree ("user_id","trial");--> statement-breakpoint
CREATE INDEX "gauntlet_attempt_trial_idx" ON "gauntlet_attempt" USING btree ("trial","status","finished_at");