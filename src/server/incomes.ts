// A change of income, which applies to the whole Current Period and later ones.
// Past Open Periods keep the old one.
import { and, eq, gte } from 'drizzle-orm';
import { currentMonth } from '../calendar/today.ts';
import type { Transaction } from '../database/database.ts';
import { periodMembers } from '../database/schema.ts';
import { isStorableCents } from '../money/money.ts';
import type { Refusal } from '../permissions/change-group.ts';
import { may } from '../permissions/permissions.ts';
import { writeAsMember, type NotWritten } from './month-access.ts';

export interface NewIncome {
  memberId: string;
  incomeCents: number;
}

type IncomeSave =
  | { outcome: 'done' }
  /** One of them isn't counted in the current month. */
  | { outcome: 'not-a-member' }
  | Refusal
  | NotWritten;

/** Whether the month counts each of these Members, which includes one who left in it. */
async function allCounted(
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

/** Changes these Members' incomes: all of them, or none. */
export async function changeIncomes(
  headers: Headers,
  { groupId, incomes }: { groupId: string; incomes: NewIncome[] },
): Promise<IncomeSave> {
  if (!incomes.every(({ incomeCents }) => isStorableCents(incomeCents))) {
    throw new Error('An income is a whole number of cents, 0 or more.');
  }
  const month = currentMonth();
  const write = { groupId, dates: [month] as [string] };
  const saved = await writeAsMember(headers, write, async (transaction, actor) => {
    const ownOnly = incomes.every(({ memberId }) => memberId === actor.memberId);
    if (!may(actor, ownOnly ? 'change-own-income' : 'change-others-income')) {
      return { outcome: 'refused', role: actor.role } as const;
    }
    if (!(await allCounted(transaction, { groupId, month }, incomes))) {
      return { outcome: 'not-a-member' } as const;
    }
    for (const { memberId, incomeCents } of incomes) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one connection runs one query at a time
      await transaction
        .update(periodMembers)
        .set({ incomeCents })
        .where(
          and(
            eq(periodMembers.groupId, groupId),
            eq(periodMembers.memberId, memberId),
            // A new month can start between choosing the date and getting the locks.
            gte(periodMembers.month, month),
          ),
        );
    }
    return { outcome: 'done' } as const;
  });
  return saved;
}
