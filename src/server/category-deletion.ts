// Deleting a Budget Category, which only ever changes the Current Period and what
// comes after it: past Open Periods and archived months keep it.
import { and, eq, gte } from 'drizzle-orm';
import { isMonth } from '../calendar/months.ts';
import { currentMonth } from '../calendar/today.ts';
import { isUuid, type Transaction } from '../database/database.ts';
import { expenses, periodCategories, transfers } from '../database/schema.ts';
import type { Refusal } from '../permissions/change-group.ts';
import { may, type Action } from '../permissions/permissions.ts';
import { writeAsMember, type NotWritten } from './month-access.ts';

interface Sent {
  groupId: string;
  categoryId: string;
  /** The month on screen, which was the current one. */
  month: string;
}

type Answer =
  | { outcome: 'done' }
  /** The month doesn't have the category any more. */
  | { outcome: 'deleted' }
  /** `month` is over, so nothing changed. */
  | { outcome: 'ended'; month: string }
  | Refusal
  | NotWritten;

/** The category's rows, from the month on. */
function rowsFrom({ groupId, categoryId, month }: Sent) {
  return and(
    eq(periodCategories.groupId, groupId),
    eq(periodCategories.categoryId, categoryId),
    gte(periodCategories.month, month),
  );
}

/** Runs `write` for a Member who may do `action`, while the month is still the current one. */
async function onCurrentMonth<Result>(
  headers: Headers,
  { action, sent }: { action: Action; sent: Sent },
  write: (transaction: Transaction) => Promise<Result>,
): Promise<Result | Answer> {
  const { groupId, categoryId, month } = sent;
  if (!isUuid(categoryId) || !isMonth(month)) {
    throw new Error('A category is named by its UUID, and a month by its first day.');
  }
  const answer = await writeAsMember(
    headers,
    { groupId, dates: [month] },
    (transaction, actor): Promise<Result | Answer> => {
      if (!may(actor, action)) {
        return Promise.resolve({ outcome: 'refused', role: actor.role });
      }
      // Asked here, where the months are held: the month can end while this waits.
      if (month !== currentMonth()) {
        return Promise.resolve({ outcome: 'ended', month });
      }
      return write(transaction);
    },
  );
  return answer;
}

/** Whether the month has any Expense or Transfer in the category. */
async function hasRecords(transaction: Transaction, { groupId, categoryId, month }: Sent) {
  const counts = [];
  for (const table of [expenses, transfers]) {
    const inMonth = and(
      eq(table.groupId, groupId),
      eq(table.month, month),
      eq(table.categoryId, categoryId),
    );
    // oxlint-disable-next-line eslint/no-await-in-loop -- one connection runs one query at a time
    counts.push(await transaction.$count(table, inMonth));
  }
  return counts.some((count) => count > 0);
}

/**
 * Without records this month, the category leaves it at once. With them it
 * becomes an Ending Category, which stays until the month ends and isn't copied
 * to the next one. The records are looked for here, with the months held, so one
 * added since the screen asked still counts.
 */
export function deleteCategory(headers: Headers, sent: Sent): Promise<Answer> {
  return onCurrentMonth(headers, { action: 'delete-category', sent }, async (transaction) => {
    await ((await hasRecords(transaction, sent))
      ? transaction.update(periodCategories).set({ isEnding: true }).where(rowsFrom(sent))
      : transaction.delete(periodCategories).where(rowsFrom(sent)));
    return { outcome: 'done' } as const;
  });
}

/** "Keep category": an Ending Category goes back to being like any other. */
export function keepCategory(headers: Headers, sent: Sent): Promise<Answer> {
  return onCurrentMonth(headers, { action: 'keep-category', sent }, async (transaction) => {
    const kept = await transaction
      .update(periodCategories)
      .set({ isEnding: false })
      .where(rowsFrom(sent))
      .returning({ month: periodCategories.month });
    return { outcome: kept.length > 0 ? 'done' : 'deleted' } as const;
  });
}
