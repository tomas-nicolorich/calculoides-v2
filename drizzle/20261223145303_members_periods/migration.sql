CREATE TABLE "members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"group_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"is_owner" boolean DEFAULT false NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"left_at" timestamp with time zone,
	CONSTRAINT "members_group_id_user_id_key" UNIQUE("group_id","user_id"),
	CONSTRAINT "members_group_id_id_key" UNIQUE("group_id","id"),
	CONSTRAINT "members_check" CHECK (not ("is_owner" and "left_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "period_members" (
	"group_id" uuid,
	"month" date,
	"member_id" uuid,
	"income_cents" integer NOT NULL,
	CONSTRAINT "period_members_pkey" PRIMARY KEY("group_id","month","member_id"),
	CONSTRAINT "period_members_income_cents_check" CHECK ("income_cents" >= 0)
);
--> statement-breakpoint
CREATE TABLE "periods" (
	"group_id" uuid,
	"month" date,
	"archived_at" timestamp with time zone,
	CONSTRAINT "periods_pkey" PRIMARY KEY("group_id","month"),
	CONSTRAINT "periods_month_check" CHECK (extract(day from "month") = 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "members_one_owner" ON "members" ("group_id") WHERE "is_owner";--> statement-breakpoint
CREATE INDEX "members_user_id_idx" ON "members" ("user_id");--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "period_members" ADD CONSTRAINT "period_members_group_id_month_fkey" FOREIGN KEY ("group_id","month") REFERENCES "periods"("group_id","month") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "period_members" ADD CONSTRAINT "period_members_group_id_member_id_fkey" FOREIGN KEY ("group_id","member_id") REFERENCES "members"("group_id","id");--> statement-breakpoint
ALTER TABLE "periods" ADD CONSTRAINT "periods_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE CASCADE;