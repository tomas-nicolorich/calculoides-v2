// What a Group's months hold, in the shape the calculations take.
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import type { Period, PeriodCategory } from '../calculations/period.ts';
import { resultsOf, type MonthResults } from '../calculations/results.ts';
import type { Transaction } from '../database/database.ts';
import {
  expenses,
  members,
  periodCategories,
  periodCategoryMembers,
  periodMembers,
  periods,
  transfers,
  users,
} from '../database/schema.ts';
import { savedResults } from './saved-results.ts';

function byMonth<Row extends { month: string }>(rows: Row[]): (month: string) => Row[] {
  const grouped = Map.groupBy(rows, (row) => row.month);
  return (month) => grouped.get(month) ?? [];
}

/** The rows that make up these months. One connection runs one query at a time. */
async function rowsOf(transaction: Transaction, groupId: string, months: string[]) {
  const wanted = (table: { groupId: AnyPgColumn; month: AnyPgColumn }) =>
    and(eq(table.groupId, groupId), inArray(table.month, months));
  return {
    members: byMonth(await transaction.select().from(periodMembers).where(wanted(periodMembers))),
    categories: byMonth(
      await transaction.select().from(periodCategories).where(wanted(periodCategories)),
    ),
    selections: byMonth(
      await transaction.select().from(periodCategoryMembers).where(wanted(periodCategoryMembers)),
    ),
    transfers: byMonth(await transaction.select().from(transfers).where(wanted(transfers))),
    expenses: byMonth(await transaction.select().from(expenses).where(wanted(expenses))),
  };
}

/** A Budget Category as one month has it. */
interface MonthCategory extends PeriodCategory {
  name: string;
  icon: string | null;
  /** "Show who owes whom". */
  showsAmountsOwed: boolean;
  /** It is deleted, and stays until the month ends. */
  isEnding: boolean;
}

/** In no particular order: a screen sorts them. */
function categoriesFrom(rows: Awaited<ReturnType<typeof rowsOf>>, month: string): MonthCategory[] {
  const selections = rows.selections(month);
  return rows.categories(month).map((category) => ({
    id: category.categoryId,
    name: category.name,
    icon: category.icon,
    amount: category.amountCents,
    appliesTo: category.appliesToEveryone
      ? ('everyone' as const)
      : selections
          .filter((row) => row.categoryId === category.categoryId)
          .map((row) => row.memberId),
    showsAmountsOwed: category.showsAmountsOwed,
    isEnding: category.isEnding,
  }));
}

function periodFrom(rows: Awaited<ReturnType<typeof rowsOf>>, month: string): Period {
  return {
    members: rows.members(month).map((row) => ({ id: row.memberId, income: row.incomeCents })),
    categories: categoriesFrom(rows, month),
    transfers: rows.transfers(month).map(({ categoryId, giverId, receiverId, amountCents }) => ({
      categoryId,
      giverId,
      receiverId,
      amount: amountCents,
    })),
    expenses: rows.expenses(month).map(({ categoryId, payerId, amountCents }) => ({
      categoryId,
      payerId,
      amount: amountCents,
    })),
  };
}

/** A Member as one month counts them. */
export interface MonthMember {
  id: string;
  name: string;
  income: number;
  /** They have left the Group, in that month or since. */
  isFormer: boolean;
}

/** One month of a Group, with its Members named, in the order they joined. */
export interface Month extends Period {
  members: MonthMember[];
  categories: MonthCategory[];
  /** An Archive closed it. */
  isArchived: boolean;
  /** What screens show of its figures: saved ones for an archived month. */
  results: MonthResults;
}

/** The Members a month counts. Their order gives each their colour on screen. */
export async function membersIn(
  transaction: Transaction,
  groupId: string,
  month: string,
): Promise<MonthMember[]> {
  const counted = await transaction
    .select({
      id: members.id,
      name: users.name,
      income: periodMembers.incomeCents,
      leftAt: members.leftAt,
    })
    .from(periodMembers)
    .innerJoin(members, eq(members.id, periodMembers.memberId))
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(eq(periodMembers.groupId, groupId), eq(periodMembers.month, month)))
    .orderBy(asc(members.joinedAt), asc(members.id));
  return counted.map(({ id, name, income, leftAt }) => ({
    id,
    name,
    income,
    isFormer: leftAt !== null,
  }));
}

/**
 * One month of a Group, open or archived, or nothing if the Group has no Period
 * for it. Like `openPeriods`, it needs a "repeatable read" transaction, with the
 * missing months created before it.
 */
export async function readMonth(
  transaction: Transaction,
  groupId: string,
  month: string,
): Promise<Month | null> {
  const [kept] = await transaction
    .select({ archivedAt: periods.archivedAt })
    .from(periods)
    .where(and(eq(periods.groupId, groupId), eq(periods.month, month)));
  if (kept === undefined) {
    return null;
  }
  const rows = await rowsOf(transaction, groupId, [month]);
  const period = {
    ...periodFrom(rows, month),
    members: await membersIn(transaction, groupId, month),
    categories: categoriesFrom(rows, month),
  };
  const isArchived = kept.archivedAt !== null;
  const results = isArchived ? await savedResults(transaction, groupId, month) : resultsOf(period);
  return { ...period, isArchived, results };
}

/**
 * The Group's Open Periods, oldest first. Read them in a "repeatable read"
 * transaction, or a change in between can mix two states. Create the missing
 * months before it.
 */
export async function openPeriods(
  transaction: Transaction,
  groupId: string,
): Promise<{ month: string; period: Period }[]> {
  const open = await transaction
    .select({ month: periods.month })
    .from(periods)
    .where(and(eq(periods.groupId, groupId), isNull(periods.archivedAt)))
    .orderBy(asc(periods.month));
  const months = open.map((row) => row.month);
  const rows = await rowsOf(transaction, groupId, months);
  return months.map((month) => ({ month, period: periodFrom(rows, month) }));
}
