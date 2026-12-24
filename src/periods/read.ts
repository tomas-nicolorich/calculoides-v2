// What a Group's months hold, in the shape the calculations take.
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import type { Period } from '../calculations/period.ts';
import type { Transaction } from '../database/database.ts';
import {
  expenses,
  periodCategories,
  periodCategoryMembers,
  periodMembers,
  periods,
  transfers,
} from '../database/schema.ts';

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

function periodFrom(rows: Awaited<ReturnType<typeof rowsOf>>, month: string): Period {
  const selections = rows.selections(month);
  return {
    members: rows.members(month).map((row) => ({ id: row.memberId, income: row.incomeCents })),
    categories: rows.categories(month).map((category) => ({
      id: category.categoryId,
      amount: category.amountCents,
      appliesTo: category.appliesToEveryone
        ? ('everyone' as const)
        : selections
            .filter((row) => row.categoryId === category.categoryId)
            .map((row) => row.memberId),
    })),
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
