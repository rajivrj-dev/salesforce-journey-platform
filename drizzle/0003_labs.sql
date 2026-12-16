CREATE TABLE "lab_attempt" (
	"user_id" text NOT NULL,
	"lab_slug" text NOT NULL,
	"choice" integer NOT NULL,
	"reasoning" text DEFAULT '' NOT NULL,
	"correct" boolean NOT NULL,
	"submitted_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "lab_attempt_user_id_lab_slug_pk" PRIMARY KEY("user_id","lab_slug")
);
--> statement-breakpoint
ALTER TABLE "lab_attempt" ADD CONSTRAINT "lab_attempt_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lab_attempt_lab_idx" ON "lab_attempt" USING btree ("lab_slug");