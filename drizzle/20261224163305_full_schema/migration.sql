CREATE TYPE "invitation_status" AS ENUM('unanswered', 'accepted', 'declined');--> statement-breakpoint
CREATE TABLE "archived_amounts_owed" (
	"group_id" uuid,
	"month" date,
	"from_member_id" uuid,
	"to_member_id" uuid,
	"amount_cents" integer NOT NULL,
	CONSTRAINT "archived_amounts_owed_pkey" PRIMARY KEY("group_id","month","from_member_id","to_member_id"),
	CONSTRAINT "archived_amounts_owed_amount_cents_check" CHECK ("amount_cents" > 0),
	CONSTRAINT "archived_amounts_owed_check" CHECK ("from_member_id" <> "to_member_id")
);
--> statement-breakpoint
CREATE TABLE "archived_quotas" (
	"group_id" uuid,
	"month" date,
	"category_id" uuid,
	"member_id" uuid,
	"quota_cents" integer NOT NULL,
	CONSTRAINT "archived_quotas_pkey" PRIMARY KEY("group_id","month","category_id","member_id"),
	CONSTRAINT "archived_quotas_quota_cents_check" CHECK ("quota_cents" >= 0)
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"group_id" uuid NOT NULL,
	CONSTRAINT "categories_group_id_id_key" UNIQUE("group_id","id")
);
--> statement-breakpoint
CREATE TABLE "custom_contributions" (
	"group_id" uuid NOT NULL,
	"goal_id" uuid,
	"member_id" uuid,
	"amount_cents" integer NOT NULL,
	CONSTRAINT "custom_contributions_pkey" PRIMARY KEY("goal_id","member_id"),
	CONSTRAINT "custom_contributions_amount_cents_check" CHECK ("amount_cents" >= 0)
);
--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"group_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"payer_id" uuid NOT NULL,
	"description" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"date" date NOT NULL,
	"month" date GENERATED ALWAYS AS (date_trunc('month', date::timestamp)::date) STORED NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expenses_description_check" CHECK ("description" <> ''),
	CONSTRAINT "expenses_amount_cents_check" CHECK ("amount_cents" > 0)
);
--> statement-breakpoint
CREATE TABLE "invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"group_id" uuid NOT NULL,
	"email" text NOT NULL,
	"token_hash" text NOT NULL CONSTRAINT "invitations_token_hash_key" UNIQUE,
	"status" "invitation_status" DEFAULT 'unanswered'::"invitation_status" NOT NULL,
	"sent_by" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"email_failed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invitations_email_check" CHECK ("email" = lower("email"))
);
--> statement-breakpoint
CREATE TABLE "period_categories" (
	"group_id" uuid,
	"month" date,
	"category_id" uuid,
	"name" text NOT NULL,
	"icon" text,
	"amount_cents" integer NOT NULL,
	"applies_to_everyone" boolean NOT NULL,
	"shows_amounts_owed" boolean DEFAULT false NOT NULL,
	"is_ending" boolean DEFAULT false NOT NULL,
	CONSTRAINT "period_categories_pkey" PRIMARY KEY("group_id","month","category_id"),
	CONSTRAINT "period_categories_name_check" CHECK ("name" <> ''),
	CONSTRAINT "period_categories_amount_cents_check" CHECK ("amount_cents" >= 0)
);
--> statement-breakpoint
CREATE TABLE "period_category_members" (
	"group_id" uuid,
	"month" date,
	"category_id" uuid,
	"member_id" uuid,
	CONSTRAINT "period_category_members_pkey" PRIMARY KEY("group_id","month","category_id","member_id")
);
--> statement-breakpoint
CREATE TABLE "savings_goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"group_id" uuid NOT NULL,
	"name" text NOT NULL,
	"icon" text,
	"target_cents" integer NOT NULL,
	"current_cents" integer DEFAULT 0 NOT NULL,
	"target_month" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "savings_goals_group_id_id_key" UNIQUE("group_id","id"),
	CONSTRAINT "savings_goals_name_check" CHECK ("name" <> ''),
	CONSTRAINT "savings_goals_target_cents_check" CHECK ("target_cents" > 0),
	CONSTRAINT "savings_goals_current_cents_check" CHECK ("current_cents" >= 0),
	CONSTRAINT "savings_goals_target_month_check" CHECK (extract(day from "target_month") = 1)
);
--> statement-breakpoint
CREATE TABLE "settlements" (
	"group_id" uuid,
	"month" date,
	"member_id" uuid,
	"paid_cents" integer NOT NULL,
	"quota_cents" integer NOT NULL,
	"income_percentage" numeric(4,1) NOT NULL,
	CONSTRAINT "settlements_pkey" PRIMARY KEY("group_id","month","member_id"),
	CONSTRAINT "settlements_paid_cents_check" CHECK ("paid_cents" >= 0),
	CONSTRAINT "settlements_income_percentage_check" CHECK ("income_percentage" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "transfers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"group_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"giver_id" uuid NOT NULL,
	"receiver_id" uuid NOT NULL,
	"amount_cents" integer NOT NULL,
	"date" date NOT NULL,
	"month" date GENERATED ALWAYS AS (date_trunc('month', date::timestamp)::date) STORED NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transfers_amount_cents_check" CHECK ("amount_cents" > 0),
	CONSTRAINT "transfers_check" CHECK ("giver_id" <> "receiver_id")
);
--> statement-breakpoint
CREATE INDEX "custom_contributions_group_id_member_id_idx" ON "custom_contributions" ("group_id","member_id");--> statement-breakpoint
CREATE INDEX "expenses_group_id_month_category_id_idx" ON "expenses" ("group_id","month","category_id");--> statement-breakpoint
CREATE INDEX "expenses_group_id_date_idx" ON "expenses" ("group_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "invitations_one_per_email" ON "invitations" ("group_id","email") WHERE "status" <> 'accepted';--> statement-breakpoint
CREATE INDEX "invitations_email_idx" ON "invitations" ("email");--> statement-breakpoint
CREATE INDEX "transfers_group_id_month_category_id_idx" ON "transfers" ("group_id","month","category_id");--> statement-breakpoint
CREATE INDEX "transfers_group_id_date_idx" ON "transfers" ("group_id","date");--> statement-breakpoint
ALTER TABLE "archived_amounts_owed" ADD CONSTRAINT "archived_amounts_owed_group_id_month_from_member_id_fkey" FOREIGN KEY ("group_id","month","from_member_id") REFERENCES "period_members"("group_id","month","member_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "archived_amounts_owed" ADD CONSTRAINT "archived_amounts_owed_group_id_month_to_member_id_fkey" FOREIGN KEY ("group_id","month","to_member_id") REFERENCES "period_members"("group_id","month","member_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "archived_quotas" ADD CONSTRAINT "archived_quotas_group_id_month_category_id_fkey" FOREIGN KEY ("group_id","month","category_id") REFERENCES "period_categories"("group_id","month","category_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "archived_quotas" ADD CONSTRAINT "archived_quotas_group_id_month_member_id_fkey" FOREIGN KEY ("group_id","month","member_id") REFERENCES "period_members"("group_id","month","member_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "custom_contributions" ADD CONSTRAINT "custom_contributions_group_id_goal_id_fkey" FOREIGN KEY ("group_id","goal_id") REFERENCES "savings_goals"("group_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "custom_contributions" ADD CONSTRAINT "custom_contributions_group_id_member_id_fkey" FOREIGN KEY ("group_id","member_id") REFERENCES "members"("group_id","id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_group_id_month_category_id_fkey" FOREIGN KEY ("group_id","month","category_id") REFERENCES "period_categories"("group_id","month","category_id");--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_group_id_month_payer_id_fkey" FOREIGN KEY ("group_id","month","payer_id") REFERENCES "period_members"("group_id","month","member_id");--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_sent_by_fkey" FOREIGN KEY ("sent_by") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "period_categories" ADD CONSTRAINT "period_categories_group_id_month_fkey" FOREIGN KEY ("group_id","month") REFERENCES "periods"("group_id","month") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "period_categories" ADD CONSTRAINT "period_categories_group_id_category_id_fkey" FOREIGN KEY ("group_id","category_id") REFERENCES "categories"("group_id","id");--> statement-breakpoint
ALTER TABLE "period_category_members" ADD CONSTRAINT "period_category_members_group_id_month_category_id_fkey" FOREIGN KEY ("group_id","month","category_id") REFERENCES "period_categories"("group_id","month","category_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "period_category_members" ADD CONSTRAINT "period_category_members_group_id_month_member_id_fkey" FOREIGN KEY ("group_id","month","member_id") REFERENCES "period_members"("group_id","month","member_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "savings_goals" ADD CONSTRAINT "savings_goals_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "settlements" ADD CONSTRAINT "settlements_group_id_month_member_id_fkey" FOREIGN KEY ("group_id","month","member_id") REFERENCES "period_members"("group_id","month","member_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_group_id_month_category_id_fkey" FOREIGN KEY ("group_id","month","category_id") REFERENCES "period_categories"("group_id","month","category_id");--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_group_id_month_giver_id_fkey" FOREIGN KEY ("group_id","month","giver_id") REFERENCES "period_members"("group_id","month","member_id");--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_group_id_month_receiver_id_fkey" FOREIGN KEY ("group_id","month","receiver_id") REFERENCES "period_members"("group_id","month","member_id");