CREATE TABLE "login_failures" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "login_failures_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"email" text NOT NULL,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sessions" ALTER COLUMN "leader_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "leaders" ADD COLUMN "password_hash" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "volunteer_id" integer;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "password_hash" text;--> statement-breakpoint
ALTER TABLE "volunteers" ADD COLUMN "must_change_password" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_volunteer_id_volunteers_id_fk" FOREIGN KEY ("volunteer_id") REFERENCES "public"."volunteers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- R21: a volunteer's e-mail is their sign-in, so it must be unique. Normalise it
-- (trimmed, lower case, empty = none); when several volunteers share one, the
-- lowest id keeps it and the others lose it (they just cannot sign in).
UPDATE "volunteers" SET "email" = NULLIF(lower(btrim("email")), '');--> statement-breakpoint
UPDATE "volunteers" v SET "email" = NULL
  WHERE v."email" IS NOT NULL
    AND EXISTS (SELECT 1 FROM "volunteers" o WHERE o."email" = v."email" AND o."id" < v."id");--> statement-breakpoint
CREATE UNIQUE INDEX "volunteers_email_unique" ON "volunteers" USING btree ("email") WHERE "volunteers"."email" is not null;