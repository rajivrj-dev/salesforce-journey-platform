CREATE TABLE "question" (
	"id" text PRIMARY KEY NOT NULL,
	"bank" text NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"source" text NOT NULL,
	"level" text NOT NULL,
	"difficulty" text NOT NULL,
	"topics" jsonb NOT NULL,
	"title" text NOT NULL,
	"scenario" text NOT NULL,
	"code" jsonb,
	"prompt" text NOT NULL,
	"choices" jsonb NOT NULL,
	"takeaway" text NOT NULL,
	"minutes" integer,
	"sort" integer DEFAULT 0 NOT NULL,
	"note" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"published_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "question" ADD CONSTRAINT "question_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "question_bank_status_idx" ON "question" USING btree ("bank","status");--> statement-breakpoint
CREATE INDEX "question_kind_level_idx" ON "question" USING btree ("kind","level","status");