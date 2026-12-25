// A change of income, which applies to the whole Current Period and later ones.
// Past Open Periods keep the old one.
import { and, eq, gte, type SQL } from 'drizzle-orm';
import type { Transaction } from '../database/database.ts';
import { periodMembers } from '../database/schema.ts';
import { isStorableCents } from '../money/money.ts';
import type { Refusal } from '../permissions/change-group.ts';
import { mayChangeRows } from '../permissions/permissions.ts';
import { ifEnded, writeAsMember, type Ended, type NotWritten } from './month-access.ts';

export interface NewIncome {
  memberId: string;
  incomeCents: number;
}

type IncomeSave =
  | { outcome: 'done' }
  /** One of them isn't counted in the current month. */
  | { outcome: 'not-a-member' }
  | Ended
  | Refusal
  | NotWritten;

/** Throws unless each income is an amount that can be saved. */
export function checkIncomes(incomes: NewIncome[]): void {
  if (!incomes.every(({ incomeCents }) => isStorableCents(incomeCents))) {
    throw new Error('An income is a whole number of cents, 0 or more.');
  }
}

/** Whether the month counts each of these Members, which includes one who left in it. */
export async function allCounted(
  transaction: Transaction,
  { groupId, month }: { groupId: string; month: string },
  incomes: NewIncome[],
): Promise<boolean> {
  const counted = await transaction
    .select({ memberId: periodMembers.memberId })
    .from(periodMembers)
    .where(and(eq(periodMembers.groupId, groupId), eq(periodMembers.month, month)));
  const ids = new Set(counted.map((row) => row.memberId));
  return incomes.every(({ memberId }) => ids.has(memberId));
}

/** Writes each income into the Member's rows of the months that `months` matches. */
export async function writeIncomes(
  transaction: Transaction,
  { groupId, months }: { groupId: string; months: SQL },
  incomes: NewIncome[],
): Promise<void> {
  for (const { memberId, incomeCents } of incomes) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one connection runs one query at a time
    await transaction
      .update(periodMembers)
      .set({ incomeCents })
      .where(and(eq(periodMembers.groupId, groupId), eq(periodMembers.memberId, memberId), months));
  }
}

/**
 * Changes these Members' incomes: all of them, or none. `month` is the one the
 * form had on screen, which the change starts with.
 */
export async function changeIncomes(
  headers: Headers,
  { groupId, month, incomes }: { groupId: string; month: string; incomes: NewIncome[] },
): Promise<IncomeSave> {
  checkIncomes(incomes);
  const write = { groupId, dates: [month] as [string] };
  const saved = await writeAsMember(headers, write, async (transaction, actor) => {
    const memberIds = incomes.map(({ memberId }) => memberId);
    const actions = { own: 'change-own-income', others: 'change-others-income' } as const;
    if (!mayChangeRows(actor, memberIds, actions)) {
      return { outcome: 'refused', role: actor.role } as const;
    }
    const ended = ifEnded(month);
    if (ended !== null) {
      return ended;
    }
    if (!(await allCounted(transaction, { groupId, month }, incomes))) {
      return { outcome: 'not-a-member' } as const;
    }
    // A new month can start between choosing the date and getting the locks.
    const months = gte(periodMembers.month, month);
    await writeIncomes(transaction, { groupId, months }, incomes);
    return { outcome: 'done' } as const;
  });
  return saved;
}
