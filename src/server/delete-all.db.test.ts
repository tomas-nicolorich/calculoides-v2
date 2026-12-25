// "Delete all" of one month's Expenses or Transfers. Who may do it is in
// permissions.db.test.ts.
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { archive } from '../../test/categories.ts';
import { bill, listed, openFlat } from '../../test/expenses.ts';
import { quotasOf } from '../../test/rent-flat.ts';
import { move, transfersPage } from '../../test/transfers.ts';
import { deleteAll, type DeleteAll } from './delete-all.ts';
import { createExpense } from './expenses.ts';
import { createTransfer } from './transfers.ts';

const done = { outcome: 'done' } as const;

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

type Flat = Awaited<ReturnType<typeof openFlat>>;

/** An Expense of each of these days, the second one paid by Mel and the others by Olga. */
async function expensesOn(group: Flat, days: string[]) {
  await Promise.all(
    days.map((date, index) => {
      const payerId = index === 1 ? group.mel : group.olga;
      const input = { ...bill(group), expenseId: randomUUID(), date, payerId };
      return createExpense(group.people.Owner.headers, input);
    }),
  );
}

/** The dates of the month's Expenses, newest first. */
const datesIn = async (group: Flat, month: string) =>
  (await listed(group, { month })).map(([date]) => date);

/** A Transfer from Olga to Mel on each of these days. */
async function transfersOn(group: Flat, days: string[]) {
  await Promise.all(
    days.map((date) => createTransfer(group.people.Owner.headers, { ...move(group), date })),
  );
}

const transferDatesIn = async (group: Flat, month: string) =>
  (await transfersPage(group, { month })).transfers.map(({ date }) => date);

/** The Owner empties April of its Expenses, unless a test says otherwise. */
const emptying = (group: Flat, changed: Partial<DeleteAll> = {}) =>
  deleteAll(group.people.Owner.headers, {
    groupId: group.groupId,
    month: '2026-04-01',
    records: 'expenses',
    ...changed,
  });

/** A flat with an Expense and a Transfer in April and one of each in March. */
async function withBoth() {
  const group = await openFlat();
  await expensesOn(group, ['2026-04-10', '2026-03-10']);
  await transfersOn(group, ['2026-04-11', '2026-03-11']);
  return group;
}

/** What March and April hold, as dates. */
const held = async (group: Flat) => ({
  expenses: [...(await datesIn(group, '2026-04-01')), ...(await datesIn(group, '2026-03-01'))],
  transfers: [
    ...(await transferDatesIn(group, '2026-04-01')),
    ...(await transferDatesIn(group, '2026-03-01')),
  ],
});

const everything = {
  expenses: ['2026-04-10', '2026-03-10'],
  transfers: ['2026-04-11', '2026-03-11'],
};

describe('Delete all', () => {
  it('deletes every Expense of the month, whoever paid, and none of another month', async () => {
    const group = await openFlat();
    await expensesOn(group, ['2026-04-01', '2026-04-15', '2026-03-31']);

    await expect(emptying(group)).resolves.toStrictEqual(done);

    await expect(datesIn(group, '2026-04-01')).resolves.toStrictEqual([]);
    await expect(datesIn(group, '2026-03-01')).resolves.toStrictEqual(['2026-03-31']);
  });

  it('keeps the Transfers when it deletes the Expenses', async () => {
    const group = await withBoth();

    await emptying(group);

    await expect(held(group)).resolves.toStrictEqual({ ...everything, expenses: ['2026-03-10'] });
  });

  it('deletes every Transfer of the month, and nothing else', async () => {
    const group = await withBoth();

    await expect(emptying(group, { records: 'transfers' })).resolves.toStrictEqual(done);

    await expect(held(group)).resolves.toStrictEqual({ ...everything, transfers: ['2026-03-11'] });
    // April's quotas are whole again, and March's still moved.
    await expect(quotasOf(group.groupId, group.olga)).resolves.toStrictEqual([
      ['2026-02-01', 75_000],
      ['2026-03-01', 65_000],
      ['2026-04-01', 75_000],
    ]);
  });

  it('empties a past Open Period too', async () => {
    const group = await withBoth();

    await expect(emptying(group, { month: '2026-03-01' })).resolves.toStrictEqual(done);

    await expect(held(group)).resolves.toStrictEqual({ ...everything, expenses: ['2026-04-10'] });
  });

  it('leaves other Groups’ records of that month', async () => {
    const group = await withBoth();
    const elsewhere = await withBoth();

    await emptying(group);
    await emptying(group, { records: 'transfers' });

    await expect(held(elsewhere)).resolves.toStrictEqual(everything);
  });

  it.each(['expenses', 'transfers'] as const)(
    'is refused for the %s of an archived month',
    async (records) => {
      const group = await withBoth();
      await archive(group.groupId, '2026-03-01');

      await expect(emptying(group, { month: '2026-03-01', records })).resolves.toStrictEqual({
        outcome: 'archived',
        month: '2026-03-01',
      });

      await expect(held(group)).resolves.toStrictEqual(everything);
    },
  );

  it('does not accept a day for a month', async () => {
    const group = await openFlat();

    await expect(emptying(group, { month: '2026-04-10' })).rejects.toThrow('A month');
  });
});
