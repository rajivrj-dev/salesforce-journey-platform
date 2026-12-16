CREATE TABLE "cohort_member" (
	"cohort_slug" text NOT NULL,
	"user_id" text NOT NULL,
	"joined_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "cohort_member_cohort_slug_user_id_pk" PRIMARY KEY("cohort_slug","user_id")
);
--> statement-breakpoint
CREATE TABLE "review_request" (
	"answer_id" text PRIMARY KEY NOT NULL,
	"cohort_slug" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "comment" ADD COLUMN "kind" text DEFAULT 'comment' NOT NULL;--> statement-breakpoint
ALTER TABLE "comment" ADD COLUMN "review" jsonb;--> statement-breakpoint
ALTER TABLE "comment" ADD COLUMN "helpful" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "cohort_member" ADD CONSTRAINT "cohort_member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_request" ADD CONSTRAINT "review_request_answer_id_answer_id_fk" FOREIGN KEY ("answer_id") REFERENCES "public"."answer"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_request" ADD CONSTRAINT "review_request_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cohort_member_user_idx" ON "cohort_member" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "review_request_cohort_idx" ON "review_request" USING btree ("cohort_slug","created_at");