CREATE TABLE "proctor_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"type" text NOT NULL,
	"severity" text NOT NULL,
	"detail" jsonb,
	"at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "proctor_session" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"ref_id" text NOT NULL,
	"user_id" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"strikes" integer DEFAULT 0 NOT NULL,
	"flags" integer DEFAULT 0 NOT NULL,
	"heartbeats" integer DEFAULT 0 NOT NULL,
	"events" integer DEFAULT 0 NOT NULL,
	"last_strike" text,
	"last_strike_at" timestamp,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"last_seen_at" timestamp DEFAULT now() NOT NULL,
	"ended_at" timestamp,
	"end_reason" text,
	"review" text,
	"reviewed_by" text,
	"reviewed_at" timestamp,
	"review_note" text
);
--> statement-breakpoint
ALTER TABLE "proctor_event" ADD CONSTRAINT "proctor_event_session_id_proctor_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."proctor_session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proctor_session" ADD CONSTRAINT "proctor_session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proctor_session" ADD CONSTRAINT "proctor_session_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "proctor_event_session_idx" ON "proctor_event" USING btree ("session_id","at");--> statement-breakpoint
CREATE UNIQUE INDEX "proctor_session_ref_idx" ON "proctor_session" USING btree ("kind","ref_id");--> statement-breakpoint
CREATE INDEX "proctor_session_status_idx" ON "proctor_session" USING btree ("status","started_at");--> statement-breakpoint
CREATE INDEX "proctor_session_user_idx" ON "proctor_session" USING btree ("user_id","started_at");