CREATE TABLE "discussion_unlock" (
	"user_id" text NOT NULL,
	"ref" text NOT NULL,
	"choice" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "discussion_unlock_user_id_ref_pk" PRIMARY KEY("user_id","ref")
);
--> statement-breakpoint
ALTER TABLE "answer" ADD COLUMN "fields" jsonb;--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN "ref" text;--> statement-breakpoint
ALTER TABLE "discussion_unlock" ADD CONSTRAINT "discussion_unlock_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post" ADD CONSTRAINT "post_ref_unique" UNIQUE("ref");--> statement-breakpoint
-- Discussion posts belong to the site, not to the member who wrote the first explanation,
-- so deleting that member's account can't cascade away everyone's explanations.
INSERT INTO "user" ("id", "name", "email", "email_verified") VALUES ('system', 'Salesforce Journey', 'system@sfjourney.invalid', false) ON CONFLICT DO NOTHING;
