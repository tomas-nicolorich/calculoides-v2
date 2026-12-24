// The reference is .scratch/calculoides-rebuild/assets/schema.sql. Constraint
// and index names are the ones Postgres gives that file, and schema.db.test.ts
// compares the two.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

const id = () => uuid().primaryKey().defaultRandom();
const instant = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => instant('created_at').notNull().defaultNow();
const updatedAt = () => instant('updated_at').notNull().defaultNow();
const userId = () => uuid('user_id').notNull();
const groupId = () => uuid('group_id').notNull();
// A month is its first day, read and written as `2026-03-01`.
const month = () => date({ mode: 'string' }).notNull();
const categoryId = () => uuid('category_id').notNull();
// A column that points at a Member.
const memberId = (name: string) => uuid(name).notNull();
const cents = (name: string) => integer(name).notNull();
// The month a record counts in, which the database works out from its date.
const monthOfDate = () =>
  month().generatedAlwaysAs(sql`date_trunc('month', date::timestamp)::date`);

// Better Auth finds these tables by their plural names and these columns by its
// own field names, which are the property names here.

export const users = pgTable(
  'users',
  {
    id: id(),
    name: text().notNull(),
    email: text().notNull(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('users_email_key').on(table.email),
    check('users_email_check', sql`${table.email} = lower(${table.email})`),
  ],
);

export const sessions = pgTable(
  'sessions',
  {
    id: id(),
    userId: userId(),
    token: text().notNull(),
    expiresAt: instant('expires_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    foreignKey({
      name: 'sessions_user_id_fkey',
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete('cascade'),
    unique('sessions_token_key').on(table.token),
    index('sessions_user_id_idx').on(table.userId),
  ],
);

export const accounts = pgTable(
  'accounts',
  {
    id: id(),
    userId: userId(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    password: text(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: instant('access_token_expires_at'),
    refreshTokenExpiresAt: instant('refresh_token_expires_at'),
    scope: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    foreignKey({
      name: 'accounts_user_id_fkey',
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete('cascade'),
    unique('accounts_provider_id_account_id_key').on(table.providerId, table.accountId),
    index('accounts_user_id_idx').on(table.userId),
  ],
);

export const verifications = pgTable(
  'verifications',
  {
    id: id(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: instant('expires_at').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('verifications_identifier_idx').on(table.identifier)],
);

// One row for each attempt that still counts towards a limit (server/attempts.ts).
export const attempts = pgTable(
  'attempts',
  {
    id: id(),
    // A SHA-256 hash of which limit it is, and for which email and network address.
    key: text().notNull(),
    expiresAt: instant('expires_at').notNull(),
  },
  (table) => [
    index('attempts_key_idx').on(table.key),
    index('attempts_expires_at_idx').on(table.expiresAt),
  ],
);

export const groups = pgTable(
  'groups',
  {
    id: id(),
    name: text().notNull(),
    createdAt: createdAt(),
  },
  (table) => [check('groups_name_check', sql`${table.name} <> ''`)],
);

// A Former Member has `leftAt` set.
export const members = pgTable(
  'members',
  {
    id: id(),
    groupId: groupId(),
    userId: userId(),
    isOwner: boolean('is_owner').notNull().default(false),
    joinedAt: instant('joined_at').notNull().defaultNow(),
    leftAt: instant('left_at'),
  },
  (table) => [
    foreignKey({
      name: 'members_group_id_fkey',
      columns: [table.groupId],
      foreignColumns: [groups.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'members_user_id_fkey',
      columns: [table.userId],
      foreignColumns: [users.id],
    }),
    unique('members_group_id_user_id_key').on(table.groupId, table.userId),
    // The target of the composite foreign keys.
    unique('members_group_id_id_key').on(table.groupId, table.id),
    check('members_check', sql`not (${table.isOwner} and ${table.leftAt} is not null)`),
    uniqueIndex('members_one_owner')
      .on(table.groupId)
      .where(sql`${table.isOwner}`),
    index('members_user_id_idx').on(table.userId),
  ],
);

export const invitationStatus = pgEnum('invitation_status', ['unanswered', 'accepted', 'declined']);

// "Expired" is not stored: it is an unanswered Invitation past `expiresAt`.
// Accepted rows stay, so that their link can lead a Member to the Group.
export const invitations = pgTable(
  'invitations',
  {
    id: id(),
    groupId: groupId(),
    email: text().notNull(),
    tokenHash: text('token_hash').notNull(),
    status: invitationStatus().notNull().default('unanswered'),
    sentBy: uuid('sent_by').notNull(),
    expiresAt: instant('expires_at').notNull(),
    emailFailed: boolean('email_failed').notNull().default(false),
    createdAt: createdAt(),
  },
  (table) => [
    foreignKey({
      name: 'invitations_group_id_fkey',
      columns: [table.groupId],
      foreignColumns: [groups.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'invitations_sent_by_fkey',
      columns: [table.sentBy],
      foreignColumns: [users.id],
    }),
    unique('invitations_token_hash_key').on(table.tokenHash),
    check('invitations_email_check', sql`${table.email} = lower(${table.email})`),
    uniqueIndex('invitations_one_per_email')
      .on(table.groupId, table.email)
      .where(sql`${table.status} <> 'accepted'`),
    index('invitations_email_idx').on(table.email),
  ],
);

// What a row of one Period points at: the Period's own copy of a Member or of a
// category. So the database refuses one that doesn't count in that month.
interface InAPeriod {
  groupId: AnyPgColumn;
  month: AnyPgColumn;
}

const toPeriodMember = (name: string, table: InAPeriod, memberColumn: AnyPgColumn) =>
  foreignKey({
    name,
    columns: [table.groupId, table.month, memberColumn],
    foreignColumns: [periodMembers.groupId, periodMembers.month, periodMembers.memberId],
  });

const toPeriodCategory = (name: string, table: InAPeriod & { categoryId: AnyPgColumn }) =>
  foreignKey({
    name,
    columns: [table.groupId, table.month, table.categoryId],
    foreignColumns: [periodCategories.groupId, periodCategories.month, periodCategories.categoryId],
  });

// One Group's calendar month.
export const periods = pgTable(
  'periods',
  {
    groupId: groupId(),
    month: month(),
    archivedAt: instant('archived_at'),
  },
  (table) => [
    primaryKey({ name: 'periods_pkey', columns: [table.groupId, table.month] }),
    foreignKey({
      name: 'periods_group_id_fkey',
      columns: [table.groupId],
      foreignColumns: [groups.id],
    }).onDelete('cascade'),
    check('periods_month_check', sql`extract(day from ${table.month}) = 1`),
  ],
);

/** Who counts in a Period, and with what income. */
export const periodMembers = pgTable(
  'period_members',
  {
    groupId: groupId(),
    month: month(),
    memberId: memberId('member_id'),
    incomeCents: cents('income_cents'),
  },
  (table) => [
    primaryKey({
      name: 'period_members_pkey',
      columns: [table.groupId, table.month, table.memberId],
    }),
    foreignKey({
      name: 'period_members_group_id_month_fkey',
      columns: [table.groupId, table.month],
      foreignColumns: [periods.groupId, periods.month],
    }).onDelete('cascade'),
    foreignKey({
      name: 'period_members_group_id_member_id_fkey',
      columns: [table.groupId, table.memberId],
      foreignColumns: [members.groupId, members.id],
    }),
    check('period_members_income_cents_check', sql`${table.incomeCents} >= 0`),
  ],
);

// Only an identity, so that one category can be followed across months.
export const categories = pgTable(
  'categories',
  {
    id: id(),
    groupId: groupId(),
  },
  (table) => [
    foreignKey({
      name: 'categories_group_id_fkey',
      columns: [table.groupId],
      foreignColumns: [groups.id],
    }).onDelete('cascade'),
    unique('categories_group_id_id_key').on(table.groupId, table.id),
  ],
);

/** A category as one Period has it. */
export const periodCategories = pgTable(
  'period_categories',
  {
    groupId: groupId(),
    month: month(),
    categoryId: categoryId(),
    name: text().notNull(),
    icon: text(),
    amountCents: cents('amount_cents'),
    // False: the Member Subset in `periodCategoryMembers`.
    appliesToEveryone: boolean('applies_to_everyone').notNull(),
    showsAmountsOwed: boolean('shows_amounts_owed').notNull().default(false),
    // An Ending Category is not copied to the next month.
    isEnding: boolean('is_ending').notNull().default(false),
  },
  (table) => [
    primaryKey({
      name: 'period_categories_pkey',
      columns: [table.groupId, table.month, table.categoryId],
    }),
    foreignKey({
      name: 'period_categories_group_id_month_fkey',
      columns: [table.groupId, table.month],
      foreignColumns: [periods.groupId, periods.month],
    }).onDelete('cascade'),
    foreignKey({
      name: 'period_categories_group_id_category_id_fkey',
      columns: [table.groupId, table.categoryId],
      foreignColumns: [categories.groupId, categories.id],
    }),
    check('period_categories_name_check', sql`${table.name} <> ''`),
    check('period_categories_amount_cents_check', sql`${table.amountCents} >= 0`),
  ],
);

/** The Member Subset. No rows and `appliesToEveryone` false: "No Members selected". */
export const periodCategoryMembers = pgTable(
  'period_category_members',
  {
    groupId: groupId(),
    month: month(),
    categoryId: categoryId(),
    memberId: memberId('member_id'),
  },
  (table) => [
    primaryKey({
      name: 'period_category_members_pkey',
      columns: [table.groupId, table.month, table.categoryId, table.memberId],
    }),
    toPeriodCategory('period_category_members_group_id_month_category_id_fkey', table).onDelete(
      'cascade',
    ),
    toPeriodMember(
      'period_category_members_group_id_month_member_id_fkey',
      table,
      table.memberId,
    ).onDelete('cascade'),
  ],
);

export const expenses = pgTable(
  'expenses',
  {
    id: id(),
    groupId: groupId(),
    categoryId: categoryId(),
    payerId: memberId('payer_id'),
    description: text().notNull(),
    amountCents: cents('amount_cents'),
    date: date({ mode: 'string' }).notNull(),
    month: monthOfDate(),
    createdAt: createdAt(),
  },
  (table) => [
    toPeriodCategory('expenses_group_id_month_category_id_fkey', table),
    toPeriodMember('expenses_group_id_month_payer_id_fkey', table, table.payerId),
    check('expenses_description_check', sql`${table.description} <> ''`),
    check('expenses_amount_cents_check', sql`${table.amountCents} > 0`),
    index('expenses_group_id_month_category_id_idx').on(
      table.groupId,
      table.month,
      table.categoryId,
    ),
    index('expenses_group_id_date_idx').on(table.groupId, table.date),
  ],
);

export const transfers = pgTable(
  'transfers',
  {
    id: id(),
    groupId: groupId(),
    categoryId: categoryId(),
    giverId: memberId('giver_id'),
    receiverId: memberId('receiver_id'),
    amountCents: cents('amount_cents'),
    date: date({ mode: 'string' }).notNull(),
    month: monthOfDate(),
    createdAt: createdAt(),
  },
  (table) => [
    toPeriodCategory('transfers_group_id_month_category_id_fkey', table),
    toPeriodMember('transfers_group_id_month_giver_id_fkey', table, table.giverId),
    toPeriodMember('transfers_group_id_month_receiver_id_fkey', table, table.receiverId),
    check('transfers_amount_cents_check', sql`${table.amountCents} > 0`),
    check('transfers_check', sql`${table.giverId} <> ${table.receiverId}`),
    index('transfers_group_id_month_category_id_idx').on(
      table.groupId,
      table.month,
      table.categoryId,
    ),
    index('transfers_group_id_date_idx').on(table.groupId, table.date),
  ],
);

// The results an Archive saves. Undoing it deletes these rows.

export const settlements = pgTable(
  'settlements',
  {
    groupId: groupId(),
    month: month(),
    memberId: memberId('member_id'),
    paidCents: cents('paid_cents'),
    // After Transfers, so it can be negative.
    quotaCents: cents('quota_cents'),
    // One decimal, as shown.
    incomePercentage: numeric('income_percentage', { precision: 4, scale: 1 }).notNull(),
  },
  (table) => [
    primaryKey({
      name: 'settlements_pkey',
      columns: [table.groupId, table.month, table.memberId],
    }),
    toPeriodMember('settlements_group_id_month_member_id_fkey', table, table.memberId).onDelete(
      'cascade',
    ),
    check('settlements_paid_cents_check', sql`${table.paidCents} >= 0`),
    check('settlements_income_percentage_check', sql`${table.incomePercentage} between 0 and 100`),
  ],
);

export const archivedQuotas = pgTable(
  'archived_quotas',
  {
    groupId: groupId(),
    month: month(),
    categoryId: categoryId(),
    memberId: memberId('member_id'),
    // Before Transfers.
    quotaCents: cents('quota_cents'),
  },
  (table) => [
    primaryKey({
      name: 'archived_quotas_pkey',
      columns: [table.groupId, table.month, table.categoryId, table.memberId],
    }),
    toPeriodCategory('archived_quotas_group_id_month_category_id_fkey', table).onDelete('cascade'),
    toPeriodMember('archived_quotas_group_id_month_member_id_fkey', table, table.memberId).onDelete(
      'cascade',
    ),
    check('archived_quotas_quota_cents_check', sql`${table.quotaCents} >= 0`),
  ],
);

export const archivedAmountsOwed = pgTable(
  'archived_amounts_owed',
  {
    groupId: groupId(),
    month: month(),
    fromMemberId: memberId('from_member_id'),
    toMemberId: memberId('to_member_id'),
    amountCents: cents('amount_cents'),
  },
  (table) => [
    primaryKey({
      name: 'archived_amounts_owed_pkey',
      columns: [table.groupId, table.month, table.fromMemberId, table.toMemberId],
    }),
    toPeriodMember(
      'archived_amounts_owed_group_id_month_from_member_id_fkey',
      table,
      table.fromMemberId,
    ).onDelete('cascade'),
    toPeriodMember(
      'archived_amounts_owed_group_id_month_to_member_id_fkey',
      table,
      table.toMemberId,
    ).onDelete('cascade'),
    check('archived_amounts_owed_amount_cents_check', sql`${table.amountCents} > 0`),
    check('archived_amounts_owed_check', sql`${table.fromMemberId} <> ${table.toMemberId}`),
  ],
);

export const savingsGoals = pgTable(
  'savings_goals',
  {
    id: id(),
    groupId: groupId(),
    name: text().notNull(),
    icon: text(),
    targetCents: cents('target_cents'),
    currentCents: cents('current_cents').default(0),
    targetMonth: date('target_month', { mode: 'string' }).notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    foreignKey({
      name: 'savings_goals_group_id_fkey',
      columns: [table.groupId],
      foreignColumns: [groups.id],
    }).onDelete('cascade'),
    unique('savings_goals_group_id_id_key').on(table.groupId, table.id),
    check('savings_goals_name_check', sql`${table.name} <> ''`),
    check('savings_goals_target_cents_check', sql`${table.targetCents} > 0`),
    check('savings_goals_current_cents_check', sql`${table.currentCents} >= 0`),
    check('savings_goals_target_month_check', sql`extract(day from ${table.targetMonth}) = 1`),
  ],
);

// Only customised Contributions. A goal without rows is on Income Split.
export const customContributions = pgTable(
  'custom_contributions',
  {
    groupId: groupId(),
    goalId: uuid('goal_id').notNull(),
    memberId: memberId('member_id'),
    amountCents: cents('amount_cents'),
  },
  (table) => [
    primaryKey({
      name: 'custom_contributions_pkey',
      columns: [table.goalId, table.memberId],
    }),
    foreignKey({
      name: 'custom_contributions_group_id_goal_id_fkey',
      columns: [table.groupId, table.goalId],
      foreignColumns: [savingsGoals.groupId, savingsGoals.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'custom_contributions_group_id_member_id_fkey',
      columns: [table.groupId, table.memberId],
      foreignColumns: [members.groupId, members.id],
    }).onDelete('cascade'),
    check('custom_contributions_amount_cents_check', sql`${table.amountCents} >= 0`),
    index('custom_contributions_group_id_member_id_idx').on(table.groupId, table.memberId),
  ],
);
