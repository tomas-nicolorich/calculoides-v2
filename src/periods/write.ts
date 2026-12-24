// Every write to a Period goes through here, so that an Archive and a change
// can't collide, and nothing reaches an archived month.
import { and, asc, eq, inArray } from 'drizzle-orm';
import { isDay, monthOf } from '../calendar/months.ts';
import { today } from '../calendar/today.ts';
import { database } from '../database/database.ts';
import { periods } from '../database/schema.ts';
import { createMissingPeriods } from './create.ts';
import type { Transaction } from './create.ts';

type PeriodWrite<Result> =
  | { outcome: 'written'; result: Result }
  /**
   * Nothing was written, because of `month`: it is archived, the Group has no
   * Period for it, or one of the dates in it is after today.
   */
  | { outcome: 'archived' | 'missing' | 'future'; month: string };

/**
 * Runs `write` in a transaction that holds the Periods of these dates, after
 * creating the Group's missing months. A month counts as its first day. Give
 * every date the change touches: moving a record has its old one and its new one.
 * Whatever `write` reads to decide something, it has to read itself, with the
 * transaction it is given.
 */
export async function writeToPeriods<Result>(
  groupId: string,
  dates: [string, ...string[]],
  write: (transaction: Transaction) => Promise<Result>,
): Promise<PeriodWrite<Result>> {
  if (!dates.every((date) => isDay(date))) {
    throw new Error('A date is written like 2026-03-15.');
  }
  const now = today();
  const future = dates.find((date) => date > now);
  if (future !== undefined) {
    return { outcome: 'future', month: monthOf(future) };
  }
  await createMissingPeriods([groupId]);
  const months = [...new Set(dates.map((date) => monthOf(date)))].toSorted();

  return database.transaction(async (transaction) => {
    // Locked from the oldest, so that two writes can't each wait for the other.
    const locked = await transaction
      .select({ month: periods.month, archivedAt: periods.archivedAt })
      .from(periods)
      .where(and(eq(periods.groupId, groupId), inArray(periods.month, months)))
      .orderBy(asc(periods.month))
      .for('update');
    const missing = months.find((month) => locked.every((period) => period.month !== month));
    if (missing !== undefined) {
      return { outcome: 'missing', month: missing };
    }
    const archived = locked.find((period) => period.archivedAt !== null);
    if (archived !== undefined) {
      return { outcome: 'archived', month: archived.month };
    }
    return { outcome: 'written', result: await write(transaction) };
  });
}
