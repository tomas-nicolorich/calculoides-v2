// Recording, changing and deleting Expenses. Who may do it is in
// permissions-expense.db.test.ts, and the list they show in is in
// expense-list.db.test.ts.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { archive } from '../../test/categories.ts';
import { confirmRemoval } from '../../test/departures.ts';
import { bill, expensesPage, listed, openFlat } from '../../test/expenses.ts';
import { ownTransaction, untilWaiting } from '../../test/locks.ts';
import { database } from '../database/database.ts';
import { expenses, periodCategories, periodMembers } from '../database/schema.ts';
import { createExpense, deleteExpense, editExpense } from './expenses.ts';
import { monthBudget } from './months.ts';

const done = { outcome: 'done' } as const;

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

type Flat = Awaited<ReturnType<typeof openFlat>>;

/** An Expense of Mel's that the Owner already recorded. */
async function recorded(group: Flat, changed: Partial<ReturnType<typeof bill>> = {}) {
  const input = { ...bill(group), ...changed };
  await createExpense(group.people.Owner.headers, input);
  return input;
}

describe('a new Expense', () => {
  it('counts in the month of its date', async () => {
    const group = await openFlat();

    await expect(
      createExpense(group.people.Member.headers, {
        ...bill(group),
        description: '  Groceries  ',
        date: '2026-03-31',
      }),
    ).resolves.toStrictEqual(done);

    await expect(listed(group, { month: '2026-03-01' })).resolves.toStrictEqual([
      ['2026-03-31', 'Groceries', 90_000],
    ]);
    await expect(listed(group)).resolves.toStrictEqual([]);
    const budget = await monthBudget(group.people.Member.headers, {
      groupId: group.groupId,
      month: '2026-03-01',
    });
    expect(budget?.expenses).toStrictEqual([
      { categoryId: group.rent, payerId: group.mel, amount: 90_000 },
    ]);
  });

  it('can be in a category its payer is not in', async () => {
    const group = await openFlat();
    await database
      .update(periodCategories)
      .set({ appliesToEveryone: false })
      .where(eq(periodCategories.groupId, group.groupId));

    await expect(createExpense(group.people.Member.headers, bill(group))).resolves.toStrictEqual(
      done,
    );
  });

  it('is refused with a date after today in Madrid', async () => {
    const group = await openFlat();

    await expect(
      createExpense(group.people.Member.headers, { ...bill(group), date: '2026-04-16' }),
    ).resolves.toStrictEqual({ outcome: 'future', month: '2026-04-01' });

    await expect(listed(group)).resolves.toStrictEqual([]);
  });

  it('is refused before the Group’s first month', async () => {
    const group = await openFlat();

    await expect(
      createExpense(group.people.Member.headers, { ...bill(group), date: '2026-01-31' }),
    ).resolves.toStrictEqual({ outcome: 'missing', month: '2026-01-01' });
  });

  it('is refused in an archived month', async () => {
    const group = await openFlat();
    await archive(group.groupId, '2026-03-01');

    await expect(
      createExpense(group.people.Member.headers, { ...bill(group), date: '2026-03-10' }),
    ).resolves.toStrictEqual({ outcome: 'archived', month: '2026-03-01' });

    await expect(listed(group, { month: '2026-03-01' })).resolves.toStrictEqual([]);
  });

  it.each([
    ['no description', { description: '  ' }],
    ['an amount of nothing', { amountCents: 0 }],
    ['an amount below nothing', { amountCents: -1 }],
    ['part of a cent', { amountCents: 10.5 }],
    ['a day there is not', { date: '2026-02-30' }],
  ])('is not accepted with %s', async (_wrong, changed) => {
    const group = await openFlat();

    await expect(
      createExpense(group.people.Member.headers, { ...bill(group), ...changed }),
    ).rejects.toThrow('An Expense');
  });

  it('is saved once when trying again sends it again, with what was sent last', async () => {
    const group = await openFlat();
    const input = bill(group);
    await createExpense(group.people.Member.headers, input);

    await expect(
      createExpense(group.people.Member.headers, { ...input, amountCents: 95_000 }),
    ).resolves.toStrictEqual(done);

    await expect(listed(group)).resolves.toStrictEqual([['2026-04-10', 'Rent for April', 95_000]]);
  });

  it('moves, instead of doubling, when it is sent again with a date in another month', async () => {
    const group = await openFlat();
    const input = bill(group);
    await createExpense(group.people.Member.headers, input);

    await createExpense(group.people.Member.headers, { ...input, date: '2026-03-10' });

    await expect(listed(group)).resolves.toStrictEqual([]);
    await expect(listed(group, { month: '2026-03-01' })).resolves.toHaveLength(1);
  });

  it('is refused under the ID of another Group’s Expense', async () => {
    const group = await openFlat();
    const elsewhere = await openFlat();
    const theirs = await recorded(elsewhere);

    await expect(
      createExpense(group.people.Member.headers, {
        ...bill(group),
        expenseId: theirs.expenseId,
      }),
    ).resolves.toStrictEqual({ outcome: 'deleted' });

    await expect(listed(group)).resolves.toStrictEqual([]);
    await expect(listed(elsewhere)).resolves.toHaveLength(1);
  });
});

describe('who an Expense can be in the name of', () => {
  it('includes a Former Member in a month that still counts them, for the Owner', async () => {
    const group = await openFlat();
    await confirmRemoval(group.people.Owner.headers, {
      groupId: group.groupId,
      memberId: group.mel,
    });

    await expect(createExpense(group.people.Owner.headers, bill(group))).resolves.toStrictEqual(
      done,
    );

    const page = await expensesPage(group);
    expect(page.expenses.map((expense) => expense.payer)).toMatchObject([
      { name: 'Mel Member', isFormer: true },
    ]);
  });

  it('is not a Member the month doesn’t count', async () => {
    const group = await openFlat();
    await database.delete(periodMembers).where(eq(periodMembers.memberId, group.mel));

    await expect(createExpense(group.people.Owner.headers, bill(group))).resolves.toStrictEqual({
      outcome: 'not-counted',
    });

    await expect(listed(group)).resolves.toStrictEqual([]);
  });

  it('needs a category the month has', async () => {
    const group = await openFlat();

    await expect(
      createExpense(group.people.Member.headers, {
        ...bill(group),
        categoryId: crypto.randomUUID(),
      }),
    ).resolves.toStrictEqual({ outcome: 'no-category' });
  });
});

describe('a changed Expense', () => {
  it('shows what was changed, and keeps being the same one', async () => {
    const group = await openFlat();
    const input = await recorded(group);

    await expect(
      editExpense(group.people.Member.headers, {
        ...input,
        description: 'Rent',
        amountCents: 80_000,
        date: '2026-04-02',
      }),
    ).resolves.toStrictEqual(done);

    const page = await expensesPage(group);
    expect(page.expenses).toMatchObject([
      { id: input.expenseId, description: 'Rent', amountCents: 80_000, date: '2026-04-02' },
    ]);
  });

  it('moves to the month of its new date', async () => {
    const group = await openFlat();
    const input = await recorded(group);

    await editExpense(group.people.Member.headers, { ...input, date: '2026-02-28' });

    await expect(listed(group)).resolves.toStrictEqual([]);
    await expect(listed(group, { month: '2026-02-01' })).resolves.toHaveLength(1);
  });

  it.each([
    ['into', '2026-04-10', '2026-03-10'],
    ['out of', '2026-03-10', '2026-04-10'],
  ])('can’t move %s an archived month', async (_way, from, to) => {
    const group = await openFlat();
    const input = await recorded(group, { date: from });
    await archive(group.groupId, '2026-03-01');

    await expect(
      editExpense(group.people.Member.headers, { ...input, date: to }),
    ).resolves.toStrictEqual({ outcome: 'archived', month: '2026-03-01' });
  });

  it('says that it was deleted meanwhile, and doesn’t come back', async () => {
    const group = await openFlat();
    const input = await recorded(group);
    await deleteExpense(group.people.Owner.headers, input);

    await expect(editExpense(group.people.Member.headers, input)).resolves.toStrictEqual({
      outcome: 'deleted',
    });

    await expect(listed(group)).resolves.toStrictEqual([]);
  });

  it('is looked for again when it moved to an archived month while this one waited', async () => {
    const group = await openFlat();
    const input = await recorded(group);
    const other = await ownTransaction();
    try {
      await other.run('select 1 from periods where group_id = $1 for update', [group.groupId]);
      const change = editExpense(group.people.Member.headers, { ...input, amountCents: 1 });
      await untilWaiting(1);
      await other.run(`update expenses set date = '2026-03-10' where id = $1`, [input.expenseId]);
      // Only the flag, not a real Archive: it has to happen inside this
      // transaction, while the edit waits, and nothing reads the month's figures.
      await other.run(
        `update periods set archived_at = now() where group_id = $1 and month = '2026-03-01'`,
        [group.groupId],
      );
      await other.commit();

      await expect(change).resolves.toStrictEqual({ outcome: 'archived', month: '2026-03-01' });
    } finally {
      await other.commit();
    }
    await expect(listed(group, { month: '2026-03-01' })).resolves.toStrictEqual([
      ['2026-03-10', 'Rent for April', 90_000],
    ]);
  });
});

describe('a deleted Expense', () => {
  it('is gone', async () => {
    const group = await openFlat();
    const input = await recorded(group);

    await expect(deleteExpense(group.people.Member.headers, input)).resolves.toStrictEqual(done);

    await expect(
      database.select().from(expenses).where(eq(expenses.id, input.expenseId)),
    ).resolves.toStrictEqual([]);
  });

  it('is what was asked for when it is gone already', async () => {
    const group = await openFlat();
    const input = await recorded(group);
    await deleteExpense(group.people.Member.headers, input);

    await expect(deleteExpense(group.people.Member.headers, input)).resolves.toStrictEqual(done);
  });

  it('stays in an archived month', async () => {
    const group = await openFlat();
    const input = await recorded(group, { date: '2026-03-10' });
    await archive(group.groupId, '2026-03-01');

    await expect(deleteExpense(group.people.Member.headers, input)).resolves.toStrictEqual({
      outcome: 'archived',
      month: '2026-03-01',
    });

    await expect(listed(group, { month: '2026-03-01' })).resolves.toHaveLength(1);
  });
});
