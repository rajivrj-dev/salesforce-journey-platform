CREATE TABLE "gig" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"skills" text[] DEFAULT '{}' NOT NULL,
	"size" text NOT NULL,
	"budget_type" text NOT NULL,
	"budget_min" integer NOT NULL,
	"budget_max" integer NOT NULL,
	"location" text DEFAULT 'Remote' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"proposal_count" integer DEFAULT 0 NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"deleted_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gig_message" (
	"id" text PRIMARY KEY NOT NULL,
	"proposal_id" text NOT NULL,
	"user_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"read_at" timestamp
);
--> statement-breakpoint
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
CREATE TABLE "proposal" (
	"id" text PRIMARY KEY NOT NULL,
	"gig_id" text NOT NULL,
	"user_id" text NOT NULL,
	"note" text NOT NULL,
	"price" integer NOT NULL,
	"timeline" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'sent' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "gig" ADD CONSTRAINT "gig_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gig_message" ADD CONSTRAINT "gig_message_proposal_id_proposal_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."proposal"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gig_message" ADD CONSTRAINT "gig_message_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_profile" ADD CONSTRAINT "member_profile_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_gig_id_gig_id_fk" FOREIGN KEY ("gig_id") REFERENCES "public"."gig"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "gig_status_created_idx" ON "gig" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "gig_owner_idx" ON "gig" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "gig_message_proposal_idx" ON "gig_message" USING btree ("proposal_id","created_at");--> statement-breakpoint
CREATE INDEX "gig_message_sender_idx" ON "gig_message" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "member_profile_open_idx" ON "member_profile" USING btree ("open_to_work","updated_at");--> statement-breakpoint
CREATE UNIQUE INDEX "proposal_once_idx" ON "proposal" USING btree ("gig_id","user_id");--> statement-breakpoint
CREATE INDEX "proposal_user_idx" ON "proposal" USING btree ("user_id","created_at");