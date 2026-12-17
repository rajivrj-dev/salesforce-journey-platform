CREATE TABLE "member_profile" (
	"user_id" text PRIMARY KEY NOT NULL,
	"headline" text DEFAULT '' NOT NULL,
	"bio" text DEFAULT '' NOT NULL,
	"country" text DEFAULT '' NOT NULL,
	"skills" text[] DEFAULT '{}' NOT NULL,
	"certifications" text[] DEFAULT '{}' NOT NULL,
	"years_experience" integer,
	"open_to_work" boolean DEFAULT false NOT NULL,
	"work_types" text[] DEFAULT '{}' NOT NULL,
	"rate_inr" integer,
	"linkedin_url" text,
	"trailhead_url" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "member_profile" ADD CONSTRAINT "member_profile_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "member_profile_open_idx" ON "member_profile" USING btree ("open_to_work","updated_at");