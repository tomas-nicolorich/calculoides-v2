// Archiving a month and undoing it. The Group is the one of expenses.ts, whose
// months run from February to April.
import { and, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { food } from '../../test/categories.ts';
import { confirmRemoval } from '../../test/departures.ts';
import { bill, openFlat } from '../../test/expenses.ts';
import { allAtOnce, inTurn } from '../../test/locks.ts';
import { move } from '../../test/transfers.ts';
import { database } from '../database/database.ts';
import { periodCategories } from '../database/schema.ts';
import { archiveMonth, undoArchive } from './archives.ts';
import { createCategory, editCategory } from './categories.ts';
import { createExpense } from './expenses.ts';
import { fullMonth } from './history.ts';
import { changeIncomes } from './incomes.ts';
import { createTransfer } from './transfers.ts';

/**
 * Stands for a later fix to a calculation: while it is on, every amount that is
 * split by income is split equally, which every quota, Income Percentage and
 * Amount Owed depends on.
 */
const calculation = vi.hoisted(() => ({ isAltered: false }));

vi.mock(import('../calculations/split.ts'), async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    splitByIncome: (total, members) =>
      real.splitByIncome(
        total,
        calculation.isAltered ? members.map(({ id }) => ({ id, income: 0 })) : members,
      ),
  };
});

const february = '2026-02-01';
const done = { outcome: 'done' } as const;

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  calculation.isAltered = false;
  vi.useRealTimers();
});

type Flat = Awaited<ReturnType<typeof openFlat>>;

function archive({ groupId, people }: Flat, month: string) {
  return archiveMonth(people.Owner.headers, { groupId, month });
}

/** The month's page, as a Member reads it. */
function pageOf({ groupId, people }: Flat, month: string) {
  return fullMonth(people.Member.headers, { groupId, month });
}

/**
 * February with its Rent marked "Show who owes whom", €900 of it paid by Mel,
 * and €100 of quota that Olga gave Mel.
 */
async function februaryWithRecords() {
  const group = await openFlat();
  const { groupId, people } = group;
  await database
    .update(periodCategories)
    .set({ showsAmountsOwed: true })
    .where(and(eq(periodCategories.groupId, groupId), eq(periodCategories.month, february)));
  await createExpense(people.Owner.headers, { ...bill(group), date: '2026-02-10' });
  await createTransfer(people.Owner.headers, { ...move(group), date: '2026-02-11' });
  return group;
}

describe('an archived month', () => {
  it('shows the results it was archived with, after a calculation has changed', async () => {
    const group = await februaryWithRecords();
    const { olga, mel, rent } = group;
    await archive(group, february);
    calculation.isAltered = true;

    const page = await pageOf(group, february);

    expect(page?.budget.results).toStrictEqual({
      members: [
        { id: olga, incomePercentage: 75, paid: 0, quota: 65_000 },
        { id: mel, incomePercentage: 25, paid: 90_000, quota: 35_000 },
      ],
      // An Archive doesn't save the percentage inside a category.
      quotas: expect.arrayContaining([
        { categoryId: rent, memberId: olga, percentage: null, quota: 75_000 },
        { categoryId: rent, memberId: mel, percentage: null, quota: 25_000 },
      ]) as object,
      amountsOwed: [{ senderId: olga, receiverId: mel, amount: 58_500 }],
    });
    expect(page?.budget.results.quotas).toHaveLength(2);
    // An Open Period shows what the calculation says now.
    const march = await pageOf(group, '2026-03-01');
    expect(march?.budget.results.members.map((member) => member.quota)).toStrictEqual([
      50_000, 50_000,
    ]);
  });
});

function undo({ groupId, people }: Flat, month: string) {
  return undoArchive(people.Owner.headers, { groupId, month });
}

/**
 * What a month's page holds of its budget, as the Owner reads it, with the quotas
 * in an order that doesn't depend on the database's.
 */
async function figuresOf({ groupId, people }: Flat, month: string) {
  const page = await fullMonth(people.Owner.headers, { groupId, month });
  if (page === null) {
    throw new Error('The Group has the month.');
  }
  const { members, categories, results } = page.budget;
  const quotas = results.quotas
    .map(({ categoryId, memberId, quota }) => ({ categoryId, memberId, quota }))
    .toSorted((a, b) => a.memberId.localeCompare(b.memberId));
  return {
    members,
    categories,
    results: { members: results.members, quotas, amountsOwed: results.amountsOwed },
  };
}

describe('undoing an Archive', () => {
  it('makes the month an Open Period again, whose results are calculated', async () => {
    const group = await februaryWithRecords();
    await archive(group, february);
    calculation.isAltered = true;

    await expect(undo(group, february)).resolves.toStrictEqual(done);

    const page = await pageOf(group, february);
    expect(page?.isArchived).toBe(false);
    expect(page?.budget.results.members.map((member) => member.quota)).toStrictEqual([
      40_000, 60_000,
    ]);
  });

  it('leaves the month as it was, whatever changed since', async () => {
    const group = await februaryWithRecords();
    const { groupId, people, mel, rent } = group;
    const before = await figuresOf(group, february);
    await archive(group, february);
    const april = '2026-04-01';
    const changed = [
      await changeIncomes(people.Owner.headers, {
        groupId,
        month: april,
        incomes: [{ memberId: mel, incomeCents: 500_000 }],
      }),
      // A new name shows in every Open Period, and February isn't one.
      await editCategory(people.Owner.headers, {
        ...food(group),
        categoryId: rent,
        name: 'Flat rent',
        amountCents: 1,
      }),
      await createCategory(people.Owner.headers, food(group)),
      await confirmRemoval(people.Owner.headers, { groupId, memberId: mel }),
    ];

    await expect(undo(group, february)).resolves.toStrictEqual(done);

    expect(changed.map(({ outcome }) => outcome)).toStrictEqual(['done', 'done', 'done', 'done']);
    const after = await figuresOf(group, february);
    const names = (from: typeof after) => from.members.map((member) => member.name);
    expect(names(after)).toStrictEqual(names(before));
    expect(after.categories).toStrictEqual(before.categories);
    expect(after.results).toStrictEqual(before.results);
  });

  it('gives the same Settlements when the month is archived again', async () => {
    const group = await februaryWithRecords();
    await archive(group, february);
    const first = await figuresOf(group, february);
    await undo(group, february);

    await expect(archive(group, february)).resolves.toStrictEqual(done);

    await expect(figuresOf(group, february)).resolves.toStrictEqual(first);
  });

  it.each([
    { month: february, outcome: 'not-archived', what: 'an Open Period' },
    { month: '2026-04-01', outcome: 'not-archived', what: 'the current month' },
    { month: '2026-05-01', outcome: 'future', what: 'a month yet to come' },
    { month: '2026-01-01', outcome: 'missing', what: 'a month before the Group began' },
  ])('is refused for $what', async ({ month, outcome }) => {
    const group = await openFlat();

    await expect(undo(group, month)).resolves.toStrictEqual({ outcome, month });
  });

  it('is refused to a Member, saying what they are', async () => {
    const group = await openFlat();
    await archive(group, february);
    const { groupId, people } = group;

    await expect(
      undoArchive(people.Member.headers, { groupId, month: february }),
    ).resolves.toStrictEqual({ outcome: 'refused', role: 'member' });

    await expect(pageOf(group, february)).resolves.toMatchObject({ isArchived: true });
  });
});

/** What Mel paid in February, as its page says. */
async function melPaidIn(group: Flat) {
  const page = await pageOf(group, february);
  return page?.budget.results.members.find((member) => member.id === group.mel)?.paid;
}

/** An Expense of €900 that Mel paid in February. */
function februaryExpense(group: Flat) {
  return createExpense(group.people.Member.headers, { ...bill(group), date: '2026-02-10' });
}

const archived = { outcome: 'archived', month: february } as const;

// Each starts the second request while the first one holds the month's locks.
describe('at the same moment', () => {
  it('an Archive keeps out an Expense that comes after it', async () => {
    const group = await openFlat();

    const [closed, recorded] = await inTurn(
      'settlements',
      () => archive(group, february),
      () => februaryExpense(group),
    );

    expect(closed).toStrictEqual(done);
    expect(recorded).toStrictEqual(archived);
    await expect(pageOf(group, february)).resolves.toMatchObject({ expenses: [] });
    await expect(melPaidIn(group)).resolves.toBe(0);
  });

  it('an Archive waits for an Expense that comes before it, and counts it', async () => {
    const group = await openFlat();

    const [recorded, closed] = await inTurn(
      'expenses',
      () => februaryExpense(group),
      () => archive(group, february),
    );

    expect(recorded).toStrictEqual(done);
    expect(closed).toStrictEqual(done);
    await expect(melPaidIn(group)).resolves.toBe(90_000);
  });

  it('two Archives of a month close it once', async () => {
    const group = await openFlat();

    const results = await allAtOnce('settlements', [
      () => archive(group, february),
      () => archive(group, february),
    ]);

    expect(results).toContainEqual(done);
    expect(results).toContainEqual(archived);
    const page = await pageOf(group, february);
    expect(page?.budget.results.members).toHaveLength(2);
  });

  it('two undos of a month open it once', async () => {
    const group = await openFlat();
    await archive(group, february);

    const results = await allAtOnce('settlements', [
      () => undo(group, february),
      () => undo(group, february),
    ]);

    expect(results).toContainEqual(done);
    expect(results).toContainEqual({ outcome: 'not-archived', month: february });
    await expect(pageOf(group, february)).resolves.toMatchObject({ isArchived: false });
  });

  it('an Expense waits for an undo, and is then recorded', async () => {
    const group = await openFlat();
    await archive(group, february);

    const [opened, recorded] = await inTurn(
      'settlements',
      () => undo(group, february),
      () => februaryExpense(group),
    );

    expect(opened).toStrictEqual(done);
    expect(recorded).toStrictEqual(done);
    await expect(melPaidIn(group)).resolves.toBe(90_000);
  });

  it('an Archive waits for an undo, and closes the month again', async () => {
    const group = await openFlat();
    await archive(group, february);

    const [opened, closed] = await inTurn(
      'settlements',
      () => undo(group, february),
      () => archive(group, february),
    );

    expect([opened, closed]).toStrictEqual([done, done]);
    await expect(pageOf(group, february)).resolves.toMatchObject({ isArchived: true });
  });

  it('an Archive of an older month takes its turn with an undo of a newer one', async () => {
    const group = await openFlat();
    await archive(group, '2026-03-01');

    const results = await inTurn(
      'settlements',
      () => undo(group, '2026-03-01'),
      () => archive(group, february),
    );

    expect(results).toStrictEqual([done, done]);
  });
});

describe('archiving a month', () => {
  it('closes a month that has ended, for the Owner', async () => {
    const group = await openFlat();

    await expect(archive(group, february)).resolves.toStrictEqual(done);

    await expect(pageOf(group, february)).resolves.toMatchObject({ isArchived: true });
  });

  it.each([
    { month: '2026-04-01', outcome: 'not-ended', what: 'the current month' },
    { month: '2026-05-01', outcome: 'future', what: 'a month yet to come' },
    { month: '2026-01-01', outcome: 'missing', what: 'a month before the Group began' },
  ])('is refused for $what', async ({ month, outcome }) => {
    const group = await openFlat();

    await expect(archive(group, month)).resolves.toStrictEqual({ outcome, month });

    await expect(pageOf(group, '2026-04-01')).resolves.toMatchObject({ isArchived: false });
  });

  it('counts a month as ended from midnight in Madrid', async () => {
    const group = await openFlat();
    // Madrid is in May already, and UTC is still in April.
    vi.setSystemTime(new Date('2026-04-30T22:01:00Z'));

    await expect(archive(group, '2026-04-01')).resolves.toStrictEqual(done);
  });

  it('closes months in any order, one with no records too', async () => {
    const group = await openFlat();

    await expect(archive(group, '2026-03-01')).resolves.toStrictEqual(done);
    await expect(archive(group, february)).resolves.toStrictEqual(done);

    await expect(pageOf(group, '2026-03-01')).resolves.toMatchObject({ isArchived: true });
  });

  it('is refused for a month that is archived already', async () => {
    const group = await openFlat();
    await archive(group, february);

    await expect(archive(group, february)).resolves.toStrictEqual({
      outcome: 'archived',
      month: february,
    });
  });

  it('throws for a day, which is no month', async () => {
    const group = await openFlat();

    await expect(archive(group, '2026-02-15')).rejects.toThrow('month');
  });
});
