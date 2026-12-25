// What closing a Period changes, and what reopening it does. Both run inside a
// write that holds the Period: see write.ts.
import { and, eq } from 'drizzle-orm';
import { currentInstant } from '../calendar/today.ts';
import type { Transaction } from '../database/database.ts';
import { periods } from '../database/schema.ts';
import { readMonth } from './read.ts';
import { deleteResults, saveResults } from './saved-results.ts';

const periodOf = (groupId: string, month: string) =>
  and(eq(periods.groupId, groupId), eq(periods.month, month));

/** Saves the Period's results as they are now, and closes it. */
export async function archivePeriod(
  transaction: Transaction,
  groupId: string,
  month: string,
): Promise<void> {
  const read = await readMonth(transaction, groupId, month);
  if (read === null) {
    throw new Error('A Period that is held is there to be read.');
  }
  await saveResults(transaction, { groupId, month }, read.results);
  await transaction
    .update(periods)
    .set({ archivedAt: currentInstant() })
    .where(periodOf(groupId, month));
}

/** Deletes the Period's saved results, and opens it again. */
export async function reopenPeriod(
  transaction: Transaction,
  groupId: string,
  month: string,
): Promise<void> {
  await deleteResults(transaction, groupId, month);
  await transaction.update(periods).set({ archivedAt: null }).where(periodOf(groupId, month));
}
