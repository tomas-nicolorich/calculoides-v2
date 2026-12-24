// A Group with something in every table that holds part of one, and what the
// database has of a Group. Import it only from database tests: it loads the app,
// which reads its settings on import.
import { randomUUID } from 'node:crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { database } from '../src/database/database.ts';
import {
  archivedAmountsOwed,
  archivedQuotas,
  customContributions,
  expenses,
  invitations,
  members,
  periods,
  savingsGoals,
  settlements,
  transfers,
} from '../src/database/schema.ts';
import { createMissingPeriods } from '../src/periods/create.ts';
import { makeGroup } from './groups.ts';

interface Users {
  Owner: { userId: string };
  Member: { userId: string };
  'Former Member': { userId: string };
}

const february = '2026-02-01';
const march = '2026-03-01';

/** Records in two months, and what Archives of February and March save. */
async function addPast(groupId: string, categoryId: string, owner: string, member: string) {
  const inRent = { groupId, categoryId, amountCents: 5 };
  const expense = { ...inRent, payerId: owner, description: 'Rent' };
  await database
    .insert(expenses)
    .values([
      Object.assign({ date: '2026-02-10' }, expense),
      Object.assign({ date: '2026-04-10' }, expense),
    ]);
  await database
    .insert(transfers)
    .values({ ...inRent, giverId: member, receiverId: owner, date: '2026-02-11' });

  const archived = [february, march].map((month) => ({ groupId, month, memberId: owner }));
  await database
    .insert(settlements)
    .values(
      archived.map((row) =>
        Object.assign({ paidCents: 5, quotaCents: 5, incomePercentage: '1' }, row),
      ),
    );
  await database
    .insert(archivedQuotas)
    .values(archived.map((row) => Object.assign({ categoryId, quotaCents: 5 }, row)));
  await database
    .insert(archivedAmountsOwed)
    .values({ groupId, month: february, fromMemberId: member, toMemberId: owner, amountCents: 5 });
  await database
    .update(periods)
    // The database says when, because test helpers don't read the clock.
    .set({ archivedAt: sql`now()` })
    .where(and(eq(periods.groupId, groupId), inArray(periods.month, [february, march])));
}

/** An Invitation in each state, and a Savings Goal with a customised Contribution. */
async function addPlans(groupId: string, ownerUserId: string, member: string) {
  const invitation = {
    groupId,
    sentBy: ownerUserId,
    expiresAt: sql`now() + interval '7 days'`,
  };
  await database
    .insert(invitations)
    .values(
      (['unanswered', 'declined', 'accepted'] as const).map((status) =>
        Object.assign(
          { status, email: `${status}@example.com`, tokenHash: randomUUID() },
          invitation,
        ),
      ),
    );
  const goalId = randomUUID();
  await database
    .insert(savingsGoals)
    .values({ id: goalId, groupId, name: 'Sofa', targetCents: 100, targetMonth: '2026-09-01' });
  await database
    .insert(customContributions)
    .values({ groupId, goalId, memberId: member, amountCents: 5 });
}

/**
 * A Group whose first month is February 2026, with Periods up to today, which
 * has to be in April 2026 or later. February and March are archived.
 */
export async function fullGroup(people: Users) {
  const { groupId, memberIds, categoryIds } = await makeGroup({
    month: february,
    members: [
      { name: 'Olga Owner', userId: people.Owner.userId, incomeCents: 200 },
      { name: 'Mel Member', userId: people.Member.userId, incomeCents: 100 },
      { name: 'Fred Former', userId: people['Former Member'].userId, incomeCents: 100 },
    ],
    categories: [{ name: 'Rent', amountCents: 100, selected: ['Olga Owner', 'Mel Member'] }],
  });
  // Fred left in February, so the later months don't count him.
  await database
    .update(members)
    .set({ leftAt: sql`now()` })
    .where(eq(members.id, memberIds['Fred Former'] ?? ''));
  await createMissingPeriods([groupId]);
  const owner = memberIds['Olga Owner'] ?? '';
  const member = memberIds['Mel Member'] ?? '';
  const categoryId = categoryIds.Rent ?? '';
  await addPast(groupId, categoryId, owner, member);
  await addPlans(groupId, people.Owner.userId, member);
  return { groupId, owner, categoryId };
}

/** Every row of the Group, by table: `groups`, and each table with a `group_id`. */
export async function rowsOf(groupId: string): Promise<Record<string, unknown[]>> {
  const { rows: tables } = await database.execute<{ name: string }>(
    sql`select table_name as name from information_schema.columns
        where table_schema = 'public' and column_name = 'group_id'`,
  );
  const columns = [{ name: 'groups', column: 'id' }].concat(
    tables.map(({ name }) => ({ name, column: 'group_id' })),
  );
  const held = await Promise.all(
    columns.map(async ({ name, column }) => {
      const { rows } = await database.execute<{ row: unknown }>(
        sql`select to_jsonb(t) as row from ${sql.identifier(name)} t
            where t.${sql.identifier(column)} = ${groupId} order by 1`,
      );
      return [name, rows.map(({ row }) => row)] as const;
    }),
  );
  return Object.fromEntries(held);
}

/** The tables that hold nothing of the Group, or something of it. */
export async function tablesOf(
  groupId: string,
  holding: 'nothing' | 'something',
): Promise<string[]> {
  return Object.entries(await rowsOf(groupId))
    .filter(([, rows]) => (rows.length === 0) === (holding === 'nothing'))
    .map(([table]) => table);
}
