// A Group with incomes and a category, for tests of what leaving does to the
// figures. Import it only from database tests: it loads the app, which reads its
// settings on import.
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { memberFigures } from '../src/calculations/period.ts';
import { database } from '../src/database/database.ts';
import { customContributions, savingsGoals } from '../src/database/schema.ts';
import { openPeriods } from '../src/periods/read.ts';
import { flat } from './flat.ts';
import { makeGroup } from './groups.ts';

/**
 * Olga, the Owner, earns €3,000 and Mel €1,000, and Rent is €1,000, so their
 * quotas are €750 and €250. Its one Period is February 2026, so a test that runs
 * in a later month gets the months in between. Otto, the outsider everywhere
 * else, earns nothing and is a Member only when asked for.
 */
export async function rentFlat({ withOtto = false } = {}) {
  const { people } = await flat();
  const otto = { name: 'Otto Outsider', userId: people.outsider.userId, incomeCents: 0 };
  const { groupId, memberIds, categoryIds } = await makeGroup({
    month: '2026-02-01',
    members: [
      { name: 'Olga Owner', userId: people.Owner.userId, incomeCents: 300_000 },
      { name: 'Mel Member', userId: people.Member.userId, incomeCents: 100_000 },
      ...(withOtto ? [otto] : []),
    ],
    categories: [{ name: 'Rent', amountCents: 100_000 }],
  });
  return {
    groupId,
    people,
    olga: memberIds['Olga Owner'] ?? '',
    mel: memberIds['Mel Member'] ?? '',
    otto: memberIds['Otto Outsider'] ?? '',
    rent: categoryIds.Rent ?? '',
  };
}

/** A Savings Goal in which each of these Members saves an amount of their own. Returns its ID. */
export async function goalWith(groupId: string, memberIds: string[]): Promise<string> {
  const goalId = randomUUID();
  await database
    .insert(savingsGoals)
    .values({ id: goalId, groupId, name: 'Sofa', targetCents: 100, targetMonth: '2026-09-01' });
  if (memberIds.length > 0) {
    await database
      .insert(customContributions)
      .values(memberIds.map((memberId) => ({ groupId, goalId, memberId, amountCents: 5 })));
  }
  return goalId;
}

/** Who has a customised Contribution in the Group, once for each. */
export async function contributors(groupId: string): Promise<string[]> {
  const rows = await database
    .select()
    .from(customContributions)
    .where(eq(customContributions.groupId, groupId));
  return rows.map((row) => row.memberId);
}

/** A Member's quota in each Open Period, or nothing where the month doesn't count them. */
export async function quotasOf(groupId: string, memberId: string) {
  const open = await database.transaction((transaction) => openPeriods(transaction, groupId));
  return open.map(({ month, period }) => [month, memberFigures(period).get(memberId)?.quota]);
}
