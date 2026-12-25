// Every write to a Period goes through here, so that an Archive and a change
// can't collide, and nothing reaches an archived month.
import { and, asc, eq, gte } from 'drizzle-orm';
import { isDay, monthOf } from '../calendar/months.ts';
import { today } from '../calendar/today.ts';
import { database, type Transaction } from '../database/database.ts';
import { groups, periods } from '../database/schema.ts';
import { createMissingPeriods } from './create.ts';

type PeriodWrite<Result> =
  | { outcome: 'written'; result: Result }
  /**
   * Nothing was written, because of `month`: it is archived, the Group has no
   * Period for it, or one of the dates in it is after today.
   */
  | { outcome: 'archived' | 'missing' | 'future'; month: string };

/**
 * Runs `write` in a transaction that holds the Group's Periods from the month of
 * the earliest date on, after creating the missing months. A month counts as its
 * first day. Give every date the change touches: moving a record has its old one
 * and its new one. Only their months have to exist and be open. A change from the
 * Current Period on can write `month >=` it: each of those months is held.
 * Whatever `write` reads to decide something, it has to read itself, with the
 * transaction it is given. It must not change the Group's own row, because two
 * writes would deadlock.
 *
 * A change that reaches every Open Period, like a new category name, holds the
 * Group's Periods from the first one (`holdsEveryMonth`), and finds out inside
 * the write which of them are open.
 */
export async function writeToPeriods<Result>(
  groupId: string,
  dates: [string, ...string[]],
  write: (transaction: Transaction) => Promise<Result>,
  { holdsEveryMonth = false }: { holdsEveryMonth?: boolean } = {},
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
  const [earliest = ''] = months;

  return database.transaction(async (transaction) => {
    // Until this write ends, no month can be created and the Group can't be
    // deleted. A delete locks the Group first, so it can't deadlock with this.
    // Writes share this lock, and then take turns at the Periods, because each
    // holds the latest one. It has to be a statement of its own: the next one
    // sees the months that were created while this one waited.
    await transaction
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.id, groupId))
      .for('share');
    // Locked from the oldest, so that two writes can't each wait for the other.
    const locked = await transaction
      .select({ month: periods.month, archivedAt: periods.archivedAt })
      .from(periods)
      .where(
        and(
          eq(periods.groupId, groupId),
          holdsEveryMonth ? undefined : gte(periods.month, earliest),
        ),
      )
      .orderBy(asc(periods.month))
      .for('update');
    const missing = months.find((month) => locked.every((period) => period.month !== month));
    if (missing !== undefined) {
      return { outcome: 'missing', month: missing };
    }
    const archived = locked.find(
      (period) => period.archivedAt !== null && months.includes(period.month),
    );
    if (archived !== undefined) {
      return { outcome: 'archived', month: archived.month };
    }
    return { outcome: 'written', result: await write(transaction) };
  });
}
