// The Owner's corrections of a past Open Period, which change that month alone.
// Archived months refuse them, and changes from the Current Period on are in
// incomes.ts and categories.ts.
import { and, eq } from 'drizzle-orm';
import { isMonth } from '../calendar/months.ts';
import { currentMonth } from '../calendar/today.ts';
import { isUuid, type Transaction } from '../database/database.ts';
import { periodCategories, periodMembers } from '../database/schema.ts';
import { isStorableCents } from '../money/money.ts';
import type { Refusal } from '../permissions/change-group.ts';
import { may, type Action } from '../permissions/permissions.ts';
import { allCounted, checkIncomes, writeIncomes, type NewIncome } from './incomes.ts';
import { writeAsMember, type NotWritten } from './month-access.ts';

interface Target {
  groupId: string;
  /** A past one, like `2026-03-01`. */
  month: string;
}

/** Runs `write` for a Member who may do `action`, on the one month. */
function correct<Result>(
  headers: Headers,
  { action, groupId, month }: Target & { action: Action },
  write: (transaction: Transaction) => Promise<Result>,
): Promise<Result | Refusal | NotWritten> {
  // A change to the current month reaches later ones, so it isn't a correction.
  if (!isMonth(month) || month === currentMonth()) {
    throw new Error('Only a past month is corrected.');
  }
  return writeAsMember<Result | Refusal>(
    headers,
    { groupId, dates: [month] },
    (transaction, actor) =>
      may(actor, action)
        ? write(transaction)
        : Promise.resolve({ outcome: 'refused', role: actor.role } as const),
  );
}

/** Changes these Members' incomes in the month: all of them, or none. */
export async function correctIncomes(
  headers: Headers,
  { groupId, month, incomes }: Target & { incomes: NewIncome[] },
) {
  checkIncomes(incomes);
  const action = { groupId, month, action: 'correct-income' } as const;
  const saved = await correct(headers, action, async (transaction) => {
    if (!(await allCounted(transaction, { groupId, month }, incomes))) {
      return { outcome: 'not-a-member' } as const;
    }
    await writeIncomes(transaction, { groupId, months: eq(periodMembers.month, month) }, incomes);
    return { outcome: 'done' } as const;
  });
  return saved;
}

/** Changes the amount a category has in the month. */
export async function correctAmount(
  headers: Headers,
  { groupId, month, categoryId, amountCents }: Target & { categoryId: string; amountCents: number },
) {
  if (!isStorableCents(amountCents)) {
    throw new Error('An amount is a whole number of cents, 0 or more.');
  }
  const action = { groupId, month, action: 'correct-amount' } as const;
  const saved = await correct(headers, action, async (transaction) => {
    if (!isUuid(categoryId)) {
      return { outcome: 'deleted' } as const;
    }
    const corrected = await transaction
      .update(periodCategories)
      .set({ amountCents })
      .where(
        and(
          eq(periodCategories.groupId, groupId),
          eq(periodCategories.month, month),
          eq(periodCategories.categoryId, categoryId),
        ),
      )
      .returning({ categoryId: periodCategories.categoryId });
    // `deleted`: the month doesn't have the category.
    return { outcome: corrected.length > 0 ? 'done' : 'deleted' } as const;
  });
  return saved;
}
