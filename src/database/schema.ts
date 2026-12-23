// The reference is .scratch/calculoides-rebuild/assets/schema.sql. Constraint
// and index names are the ones Postgres gives that file.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const id = () => uuid().primaryKey().defaultRandom();
const instant = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => instant('created_at').notNull().defaultNow();
const updatedAt = () => instant('updated_at').notNull().defaultNow();
const userId = () => uuid('user_id').notNull();
const groupId = () => uuid('group_id').notNull();
// A month is its first day, read and written as `2026-03-01`.
const month = () => date({ mode: 'string' }).notNull();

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
    memberId: uuid('member_id').notNull(),
    incomeCents: integer('income_cents').notNull(),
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
