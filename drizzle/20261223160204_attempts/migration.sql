CREATE TABLE "attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"key" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "attempts_key_idx" ON "attempts" ("key");--> statement-breakpoint
CREATE INDEX "attempts_expires_at_idx" ON "attempts" ("expires_at");