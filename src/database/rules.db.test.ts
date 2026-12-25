// What the database itself refuses, whatever the app does (the data model ticket),
// and the order in which a Group can be deleted.
import { randomUUID } from 'node:crypto';
import { and, count, eq } from 'drizzle-orm';
import type { AnyPgColumn, PgTable } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import { makeGroup } from '../../test/groups.ts';
import { database } from './database.ts';
import {
  archivedAmountsOwed,
  archivedQuotas,
  categories,
  customContributions,
  expenses,
  groups,
  invitations,
  members,
  periodCategories,
  periodCategoryMembers,
  periodMembers,
  periods,
  savingsGoals,
  settlements,
  transfers,
  users,
} from './schema.ts';

const month = '2026-11-01';
const nextMonth = '2026-12-01';

/**
 * A Group with Ada and Ben in November, and Rent for both of them. December has
 * only Ada, and no categories. `other` is a Group of its own.
 */
async function world() {
  const flat = await makeGroup({
    month,
    members: [
      { name: 'Ada', incomeCents: 100 },
      { name: 'Ben', incomeCents: 100 },
    ],
    categories: [{ name: 'Rent', amountCents: 100, selected: ['Ada', 'Ben'] }],
  });
  const other = await makeGroup({
    month,
    members: [{ name: 'Zoe', incomeCents: 100 }],
    categories: [{ name: 'Food', amountCents: 100 }],
  });
  const groupId = flat.groupId;
  const ada = flat.memberIds.Ada ?? '';
  const ben = flat.memberIds.Ben ?? '';
  const rent = flat.categoryIds.Rent ?? '';
  await database.insert(periods).values({ groupId, month: nextMonth });
  await database
    .insert(periodMembers)
    .values({ groupId, month: nextMonth, memberId: ada, incomeCents: 100 });
  const [owner] = await database
    .select({ userId: members.userId })
    .from(members)
    .where(eq(members.id, ada));
  const expense = {
    groupId,
    categoryId: rent,
    payerId: ada,
    description: 'Rent',
    amountCents: 5,
    date: '2026-11-30',
  };
  const transfer = {
    groupId,
    categoryId: rent,
    giverId: ada,
    receiverId: ben,
    amountCents: 5,
    date: '2026-11-02',
  };
  return {
    groupId,
    ada,
    ben,
    rent,
    adaUserId: owner?.userId ?? '',
    zoe: other.memberIds.Zoe ?? '',
    food: other.categoryIds.Food ?? '',
    otherGroupId: other.groupId,
    expense,
    transfer,
  };
}

type World = Awaited<ReturnType<typeof world>>;

function invitation(to: World, email: string) {
  return {
    groupId: to.groupId,
    email,
    tokenHash: randomUUID(),
    sentBy: to.adaUserId,
    expiresAt: new Date('2027-01-01T00:00:00Z'),
  };
}

async function rentExpense(of: World): Promise<void> {
  await database.insert(expenses).values(of.expense);
}

/** Each case names the constraint that has to stop it. */
const refused: [string, string, (w: World) => Promise<unknown>][] = [
  [
    'a payer who does not count in that month',
    'expenses_group_id_month_payer_id_fkey',
    (w) => database.insert(expenses).values({ ...w.expense, payerId: w.zoe }),
  ],
  [
    'a giver who does not count in that month',
    'transfers_group_id_month_giver_id_fkey',
    (w) => database.insert(transfers).values({ ...w.transfer, giverId: w.zoe }),
  ],
  [
    'a receiver who does not count in that month',
    'transfers_group_id_month_receiver_id_fkey',
    (w) => database.insert(transfers).values({ ...w.transfer, receiverId: w.zoe }),
  ],
  [
    'a category that does not exist in that month',
    'expenses_group_id_month_category_id_fkey',
    (w) => database.insert(expenses).values({ ...w.expense, date: '2026-12-01' }),
  ],
  [
    'a record dated in a month without a Period',
    'expenses_group_id_month_category_id_fkey',
    (w) => database.insert(expenses).values({ ...w.expense, date: '2027-01-01' }),
  ],
  [
    'moving a record into a month where it does not fit',
    'expenses_group_id_month_category_id_fkey',
    async (w) => {
      await rentExpense(w);
      await database
        .update(expenses)
        .set({ date: '2026-12-01' })
        .where(eq(expenses.groupId, w.groupId));
    },
  ],
  [
    'an Expense with the category of another Group',
    'expenses_group_id_month_category_id_fkey',
    (w) => database.insert(expenses).values({ ...w.expense, categoryId: w.food }),
  ],
  [
    'a Period with the Member of another Group',
    'period_members_group_id_member_id_fkey',
    (w) =>
      database
        .insert(periodMembers)
        .values({ groupId: w.groupId, month, memberId: w.zoe, incomeCents: 1 }),
  ],
  [
    'a Period with the category of another Group',
    'period_categories_group_id_category_id_fkey',
    (w) =>
      database.insert(periodCategories).values({
        groupId: w.groupId,
        month,
        categoryId: w.food,
        name: 'Food',
        amountCents: 1,
        appliesToEveryone: true,
      }),
  ],
  [
    'a Contribution from the Member of another Group',
    'custom_contributions_group_id_member_id_fkey',
    async (w) => {
      const goalId = randomUUID();
      await database.insert(savingsGoals).values({
        id: goalId,
        groupId: w.groupId,
        name: 'Trip',
        targetCents: 100,
        targetMonth: '2027-06-01',
      });
      await database
        .insert(customContributions)
        .values({ groupId: w.groupId, goalId, memberId: w.zoe, amountCents: 10 });
    },
  ],
  [
    'a second Owner',
    'members_one_owner',
    (w) => database.update(members).set({ isOwner: true }).where(eq(members.id, w.ben)),
  ],
  [
    'an Owner who is a Former Member',
    'members_check',
    (w) => database.update(members).set({ leftAt: new Date() }).where(eq(members.id, w.ada)),
  ],
  [
    'an Expense of 0',
    'expenses_amount_cents_check',
    (w) => database.insert(expenses).values({ ...w.expense, amountCents: 0 }),
  ],
  [
    'a Transfer below 0',
    'transfers_amount_cents_check',
    (w) => database.insert(transfers).values({ ...w.transfer, amountCents: -5 }),
  ],
  [
    'a Transfer to oneself',
    'transfers_check',
    (w) => database.insert(transfers).values({ ...w.transfer, receiverId: w.ada }),
  ],
  [
    'a negative income',
    'period_members_income_cents_check',
    (w) =>
      database
        .update(periodMembers)
        .set({ incomeCents: -1 })
        .where(eq(periodMembers.groupId, w.groupId)),
  ],
  [
    'a negative category amount',
    'period_categories_amount_cents_check',
    (w) =>
      database
        .update(periodCategories)
        .set({ amountCents: -1 })
        .where(eq(periodCategories.groupId, w.groupId)),
  ],
  [
    'a month that is not a first day',
    'periods_month_check',
    (w) => database.insert(periods).values({ groupId: w.groupId, month: '2027-01-02' }),
  ],
  [
    'a second unanswered Invitation for one email',
    'invitations_one_per_email',
    async (w) => {
      await database.insert(invitations).values(invitation(w, 'c@example.com'));
      await database.insert(invitations).values(invitation(w, 'c@example.com'));
    },
  ],
  [
    'a new Invitation beside a declined one for the same email',
    'invitations_one_per_email',
    async (w) => {
      await database
        .insert(invitations)
        .values({ ...invitation(w, 'd@example.com'), status: 'declined' });
      await database.insert(invitations).values(invitation(w, 'd@example.com'));
    },
  ],
  [
    'an email with capitals',
    'invitations_email_check',
    (w) => database.insert(invitations).values(invitation(w, 'C@example.com')),
  ],
  [
    'dropping a category from a month that has records in it',
    'expenses_group_id_month_category_id_fkey',
    async (w) => {
      await rentExpense(w);
      await database.delete(periodCategories).where(eq(periodCategories.groupId, w.groupId));
    },
  ],
  [
    'dropping a Member from a month that has records of theirs',
    'expenses_group_id_month_payer_id_fkey',
    async (w) => {
      await rentExpense(w);
      await database
        .delete(periodMembers)
        .where(and(eq(periodMembers.groupId, w.groupId), eq(periodMembers.memberId, w.ada)));
    },
  ],
  [
    'deleting a User who has a Member record',
    'members_user_id_fkey',
    (w) => database.delete(users).where(eq(users.id, w.adaUserId)),
  ],
];

describe('the database refuses', () => {
  it.each(refused)('%s', async (_case, constraint, attempt) => {
    const made = await world();

    await expect(attempt(made)).rejects.toMatchObject({ cause: { constraint } });
  });

  it('nothing about an accepted Invitation beside a new one', async () => {
    const made = await world();

    await database
      .insert(invitations)
      .values({ ...invitation(made, 'e@example.com'), status: 'accepted' });

    await expect(
      database.insert(invitations).values(invitation(made, 'e@example.com')),
    ).resolves.toBeDefined();
  });
});

describe('a record', () => {
  it('counts in the month of its date', async () => {
    const made = await world();

    const [saved] = await database
      .insert(expenses)
      .values(made.expense)
      .returning({ month: expenses.month });

    expect(saved?.month).toBe(month);
  });
});

/** Every table that holds something of one Group. */
const groupTables = [
  members,
  invitations,
  periods,
  periodMembers,
  categories,
  periodCategories,
  periodCategoryMembers,
  expenses,
  transfers,
  settlements,
  archivedQuotas,
  archivedAmountsOwed,
  savingsGoals,
  customContributions,
];

/** How many rows one Group has in each table, its own row first. */
function rowsOf(groupId: string): Promise<number[]> {
  const counted = async (table: PgTable, column: AnyPgColumn) => {
    const [row] = await database.select({ rows: count() }).from(table).where(eq(column, groupId));
    return row?.rows ?? 0;
  };
  return Promise.all([
    counted(groups, groups.id),
    ...groupTables.map((table) => counted(table, table.groupId)),
  ]);
}

describe('deleting a Group', () => {
  it('leaves nothing behind in the documented order, with every table filled', async () => {
    const made = await world();
    const { groupId, ada, ben, rent } = made;
    const goalId = randomUUID();
    await database.insert(expenses).values(made.expense);
    await database.insert(transfers).values(made.transfer);
    await database.insert(invitations).values(invitation(made, 'f@example.com'));
    await database.insert(savingsGoals).values({
      id: goalId,
      groupId,
      name: 'Trip',
      targetCents: 100,
      targetMonth: '2027-06-01',
    });
    await database
      .insert(customContributions)
      .values({ groupId, goalId, memberId: ada, amountCents: 10 });
    // Only the flag and hand-made rows, not a real Archive: this tests the
    // database's own rules, and needs a row in every table.
    await database.update(periods).set({ archivedAt: new Date() }).where(eq(periods.month, month));
    await database.insert(settlements).values({
      groupId,
      month,
      memberId: ada,
      paidCents: 5,
      quotaCents: 50,
      incomePercentage: '50.0',
    });
    await database
      .insert(archivedQuotas)
      .values({ groupId, month, categoryId: rent, memberId: ada, quotaCents: 50 });
    await database
      .insert(archivedAmountsOwed)
      .values({ groupId, month, fromMemberId: ben, toMemberId: ada, amountCents: 5 });
    const otherBefore = await rowsOf(made.otherGroupId);
    const usersBefore = await database.$count(users);
    expect(await rowsOf(groupId)).not.toContain(0);

    await database.transaction(async (transaction) => {
      await transaction.delete(expenses).where(eq(expenses.groupId, groupId));
      await transaction.delete(transfers).where(eq(transfers.groupId, groupId));
      await transaction.delete(periods).where(eq(periods.groupId, groupId));
      await transaction.delete(groups).where(eq(groups.id, groupId));
    });

    const nothing = Array.from({ length: groupTables.length + 1 }, () => 0);
    await expect(rowsOf(groupId)).resolves.toStrictEqual(nothing);
    await expect(rowsOf(made.otherGroupId)).resolves.toStrictEqual(otherBefore);
    await expect(database.$count(users)).resolves.toBe(usersBefore);
  });
});
