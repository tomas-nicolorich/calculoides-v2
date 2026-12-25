// What the History screens read: the list of a Group's months, and everything of
// one of them. Each function checks the login itself, and answers a current
// Member of the Group only, whichever months count them.
import { and, asc, count, desc, eq, lte, sum } from 'drizzle-orm';
import { currentMonth } from '../calendar/today.ts';
import type { Transaction } from '../database/database.ts';
import { expenses, groups, periodCategories, periods, transfers } from '../database/schema.ts';
import { savedSettlements, type SavedSettlement } from '../periods/saved-results.ts';
import { monthExpenses } from './expense-list.ts';
import { readAsMember } from './month-access.ts';
import { budgetFor, type MonthBudget } from './months.ts';
import { monthTransfers } from './transfer-list.ts';

interface HistoryMonth {
  /** Its first day, like `2026-03-01`. */
  month: string;
  /** Every category's amount. */
  budgetCents: number;
  spentCents: number;
  /** It has an Expense or a Transfer. */
  hasRecords: boolean;
  isCurrent: boolean;
  isArchived: boolean;
  /** As the Archive saved them, or `null` for an Open Period. */
  settlements: SavedSettlement[] | null;
}

/** Each month's sum of one column, by month. */
function byMonth(rows: { month: string; cents: string | null }[]): Map<string, number> {
  // A sum of whole numbers comes as text, because it can outgrow a column.
  return new Map(rows.map(({ month, cents }) => [month, Number(cents)]));
}

/** An Archive saves one for each Member of the month, and every month has some. */
function settlementsOf(saved: Map<string, SavedSettlement[]>, month: string): SavedSettlement[] {
  const settled = saved.get(month);
  if (settled === undefined) {
    throw new Error('An archived month has no saved Settlements.');
  }
  return settled;
}

async function months(transaction: Transaction, groupId: string): Promise<HistoryMonth[]> {
  const current = currentMonth();
  const kept = await transaction
    .select({ month: periods.month, archivedAt: periods.archivedAt })
    .from(periods)
    .where(and(eq(periods.groupId, groupId), lte(periods.month, current)))
    .orderBy(desc(periods.month));
  const budgets = byMonth(
    await transaction
      .select({ month: periodCategories.month, cents: sum(periodCategories.amountCents) })
      .from(periodCategories)
      .where(eq(periodCategories.groupId, groupId))
      .groupBy(periodCategories.month),
  );
  // A month with an Expense has a sum here, so this also says which have one.
  const spent = byMonth(
    await transaction
      .select({ month: expenses.month, cents: sum(expenses.amountCents) })
      .from(expenses)
      .where(eq(expenses.groupId, groupId))
      .groupBy(expenses.month),
  );
  const moved = await transaction
    .select({ month: transfers.month, count: count() })
    .from(transfers)
    .where(eq(transfers.groupId, groupId))
    .groupBy(transfers.month)
    .orderBy(asc(transfers.month));
  const hasTransfers = new Set(moved.map((row) => row.month));
  const settled = await savedSettlements(transaction, groupId);

  return kept.map(({ month, archivedAt }) => ({
    month,
    budgetCents: budgets.get(month) ?? 0,
    spentCents: spent.get(month) ?? 0,
    hasRecords: spent.has(month) || hasTransfers.has(month),
    isCurrent: month === current,
    isArchived: archivedAt !== null,
    settlements: archivedAt === null ? null : settlementsOf(settled, month),
  }));
}

/** Every month of the Group up to the current one, which comes first. */
export function listHistory(headers: Headers, groupId: string): Promise<HistoryMonth[] | null> {
  return readAsMember(headers, groupId, (transaction) => months(transaction, groupId));
}

/** The name of a Group that the User is in, which is there to be read. */
async function nameOf(transaction: Transaction, groupId: string): Promise<string> {
  const [group] = await transaction
    .select({ name: groups.name })
    .from(groups)
    .where(eq(groups.id, groupId));
  if (group === undefined) {
    throw new Error('A Group with a Member has no row.');
  }
  return group.name;
}

interface FullMonth {
  groupName: string;
  isCurrent: boolean;
  isArchived: boolean;
  budget: MonthBudget;
  /** All of them, newest first. */
  expenses: Awaited<ReturnType<typeof monthExpenses>>;
  /** All of them, newest first. */
  transfers: Awaited<ReturnType<typeof monthTransfers>>;
}

/**
 * Everything of one month, from one state of the Group, or nothing if the Group
 * has no Period for it.
 */
export function fullMonth(
  headers: Headers,
  request: { groupId: string; month: string },
): Promise<FullMonth | null> {
  return readAsMember(headers, request.groupId, async (transaction, actor) => {
    const found = await budgetFor(transaction, actor, request);
    if (found === null) {
      return null;
    }
    return {
      groupName: await nameOf(transaction, request.groupId),
      isCurrent: request.month === currentMonth(),
      ...found,
      expenses: await monthExpenses(transaction, actor, request),
      transfers: await monthTransfers(transaction, actor, request),
    };
  });
}
