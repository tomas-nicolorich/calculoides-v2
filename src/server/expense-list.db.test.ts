// The list of the Expenses page: which Expenses it holds, in which order, what
// each one says, and the count and total of every match.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { archive, renameIn } from '../../test/categories.ts';
import { bill, expensesPage, listed, openFlat } from '../../test/expenses.ts';
import { database } from '../database/database.ts';
import { members } from '../database/schema.ts';
import { createExpense, deleteExpense } from './expenses.ts';
import { recordChoices } from './record-choices.ts';

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

type Flat = Awaited<ReturnType<typeof openFlat>>;

async function add(group: Flat, changed: Partial<ReturnType<typeof bill>>) {
  const input = { ...bill(group), ...changed };
  await createExpense(group.people.Owner.headers, input);
  return input;
}

/** Mel's Rent in March and April, and Olga's groceries in April. */
async function withExpenses() {
  const group = await openFlat();
  await add(group, { date: '2026-03-31', description: 'Rent', amountCents: 100_000 });
  await add(group, { date: '2026-04-01', description: 'Rent', amountCents: 90_000 });
  await add(group, {
    date: '2026-04-12',
    description: 'Groceries',
    amountCents: 2550,
    payerId: group.olga,
  });
  return group;
}

describe('the Expenses of a month', () => {
  it('are those dated in it, newest first, with their count and total', async () => {
    const group = await withExpenses();

    const page = await expensesPage(group);

    expect(page).toMatchObject({ role: 'owner', page: 1, pageSize: 25, count: 2 });
    expect(page.totalCents).toBe(92_550);
    expect(page.expenses).toStrictEqual([
      {
        id: expect.any(String) as string,
        description: 'Groceries',
        amountCents: 2550,
        date: '2026-04-12',
        category: { id: group.rent, name: 'Rent', icon: null },
        payer: {
          id: group.olga,
          name: 'Olga Owner',
          colorIndex: 0,
          isFormer: false,
          isSelf: true,
        },
        canChange: true,
      },
      expect.objectContaining({ description: 'Rent', date: '2026-04-01' }),
    ]);
  });

  it('of one day are listed with the last one recorded first', async () => {
    const group = await openFlat();
    await add(group, { description: 'First' });
    await add(group, { description: 'Second' });

    await expect(listed(group)).resolves.toMatchObject([
      ['2026-04-10', 'Second', 90_000],
      ['2026-04-10', 'First', 90_000],
    ]);
  });

  it('come 25 to a page, and count and total cover every page', async () => {
    const group = await openFlat();
    for (let number = 1; number <= 27; number += 1) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- in the order they are listed
      await add(group, { description: `No. ${number}`, amountCents: 100 });
    }

    const first = await expensesPage(group);
    const second = await expensesPage(group, { page: 2 });

    expect(first.expenses).toHaveLength(25);
    expect(second.expenses.map((expense) => expense.description)).toStrictEqual(['No. 2', 'No. 1']);
    expect(second).toMatchObject({ page: 2, count: 27, totalCents: 2700 });
  });

  it('fall back to the last page for one past it', async () => {
    const group = await openFlat();
    const oldest = await add(group, { description: 'Alone on page 2' });
    for (let number = 1; number <= 25; number += 1) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- in the order they are listed
      await add(group, { description: `No. ${number}` });
    }
    await expect(expensesPage(group, { page: 2 })).resolves.toMatchObject({ page: 2 });
    await deleteExpense(group.people.Owner.headers, oldest);

    const page = await expensesPage(group, { page: 2 });

    expect(page.page).toBe(1);
    expect(page.expenses).toHaveLength(25);
  });

  it('are filtered by who paid', async () => {
    const group = await withExpenses();

    const page = await expensesPage(group, { memberId: group.olga });

    expect(page).toMatchObject({ count: 1, totalCents: 2550 });
  });

  it('are filtered by category', async () => {
    const group = await withExpenses();

    await expect(listed(group, { categoryId: group.rent })).resolves.toHaveLength(2);
    await expect(listed(group, { categoryId: group.mel })).resolves.toStrictEqual([]);
  });

  it('may be changed by their payer only, unless it is the Owner', async () => {
    const group = await withExpenses();

    const page = await expensesPage(group, {}, 'Member');

    expect(page.expenses.map((expense) => [expense.description, expense.canChange])).toStrictEqual([
      ['Groceries', false],
      ['Rent', true],
    ]);
  });

  it('may not be changed once the month is archived', async () => {
    const group = await withExpenses();
    await archive(group.groupId, '2026-03-01');

    const page = await expensesPage(group, { month: '2026-03-01' });

    expect(page.expenses.map((expense) => expense.canChange)).toStrictEqual([false]);
  });
});

describe('Expenses between two dates', () => {
  it('are searched across months, both days included', async () => {
    const group = await withExpenses();

    const page = await expensesPage(group, { from: '2026-03-31', to: '2026-04-01' });

    expect(page.expenses.map((expense) => expense.date)).toStrictEqual([
      '2026-04-01',
      '2026-03-31',
    ]);
    expect(page.totalCents).toBe(190_000);
  });

  it.each([
    ['only a first day', { from: '2026-04-01' }, ['2026-04-12', '2026-04-01']],
    ['only a last day', { to: '2026-04-01' }, ['2026-04-01', '2026-03-31']],
  ])('can have %s', async (_which, range, dates) => {
    const group = await withExpenses();

    const page = await expensesPage(group, range);

    expect(page.expenses.map((expense) => expense.date)).toStrictEqual(dates);
  });

  it('each follow their own month', async () => {
    const group = await withExpenses();
    await archive(group.groupId, '2026-03-01');
    await renameIn(group.groupId, '2026-03-01', 'Old rent');

    const page = await expensesPage(group, { from: '2026-03-01' });

    expect(
      page.expenses.map((expense) => [expense.category.name, expense.canChange]),
    ).toStrictEqual([
      ['Rent', true],
      ['Rent', true],
      ['Old rent', false],
    ]);
  });
});

describe('what the filters offer', () => {
  it('is the Members and categories of the month', async () => {
    const group = await openFlat();

    await expect(
      recordChoices(group.people.Member.headers, { groupId: group.groupId, month: '2026-04-01' }),
    ).resolves.toStrictEqual({
      members: [
        { id: group.olga, name: 'Olga Owner' },
        { id: group.mel, name: 'Mel Member' },
      ],
      categories: [{ id: group.rent, name: 'Rent' }],
    });
  });

  it('is everyone and every category of the Group, once each, across months', async () => {
    const group = await openFlat({ withOtto: true });
    await database.update(members).set({ leftAt: new Date() }).where(eq(members.id, group.otto));
    await renameIn(group.groupId, '2026-02-01', 'Old rent');

    await expect(
      recordChoices(group.people.Member.headers, { groupId: group.groupId, month: null }),
    ).resolves.toStrictEqual({
      members: [
        { id: group.olga, name: 'Olga Owner' },
        { id: group.mel, name: 'Mel Member' },
        { id: group.otto, name: 'Otto Outsider' },
      ],
      // Under its newest name.
      categories: [{ id: group.rent, name: 'Rent' }],
    });
  });
});
