// What an archived month refuses, and what reaches it never. The Group is the one
// of expenses.ts, whose months run from February to April. February is archived.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { food } from '../../test/categories.ts';
import { confirmRemoval } from '../../test/departures.ts';
import { bill, openFlat } from '../../test/expenses.ts';
import { rejoin } from '../../test/rejoin.ts';
import { move } from '../../test/transfers.ts';
import { archiveMonth } from './archives.ts';
import { createCategory, editCategory } from './categories.ts';
import { deleteCategory } from './category-deletion.ts';
import { correctAmount, correctIncomes } from './corrections.ts';
import { deleteAll } from './delete-all.ts';
import { createExpense, deleteExpense, editExpense } from './expenses.ts';
import { fullMonth } from './history.ts';
import { changeIncomes } from './incomes.ts';
import { createTransfer, deleteTransfer } from './transfers.ts';

const february = '2026-02-01';
const april = '2026-04-01';

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

/** February with an Expense and a Transfer, archived, and one of each in March. */
async function archivedFebruary() {
  const group = await openFlat();
  const { headers } = group.people.Owner;
  const spent = { ...bill(group), date: '2026-02-10' };
  const moved = { ...move(group), date: '2026-02-11' };
  const open = { ...bill(group), date: '2026-03-10' };
  await createExpense(headers, spent);
  await createTransfer(headers, moved);
  await createExpense(headers, open);
  await archiveMonth(headers, { groupId: group.groupId, month: february });
  return { group, headers, spent, moved, open };
}

type Archived = Awaited<ReturnType<typeof archivedFebruary>>;

function februaryOf({ group, headers }: Archived) {
  return fullMonth(headers, { groupId: group.groupId, month: february });
}

/** Every way the Owner could change a month. */
const changes: { change: string; attempt: (archived: Archived) => Promise<unknown> }[] = [
  {
    change: 'record an Expense',
    attempt: ({ group, headers }) => createExpense(headers, { ...bill(group), date: '2026-02-12' }),
  },
  {
    change: 'edit an Expense',
    attempt: ({ headers, spent }) => editExpense(headers, { ...spent, amountCents: 1 }),
  },
  {
    change: 'move an Expense out of it',
    attempt: ({ headers, spent }) => editExpense(headers, { ...spent, date: '2026-03-10' }),
  },
  {
    change: 'move an Expense into it',
    attempt: ({ headers, open }) => editExpense(headers, { ...open, date: '2026-02-10' }),
  },
  { change: 'delete an Expense', attempt: ({ headers, spent }) => deleteExpense(headers, spent) },
  {
    change: 'record a Transfer',
    attempt: ({ group, headers }) =>
      createTransfer(headers, { ...move(group), date: '2026-02-12' }),
  },
  { change: 'delete a Transfer', attempt: ({ headers, moved }) => deleteTransfer(headers, moved) },
  {
    change: 'delete all Expenses',
    attempt: ({ group, headers }) =>
      deleteAll(headers, { groupId: group.groupId, month: february, records: 'expenses' }),
  },
  {
    change: 'delete all Transfers',
    attempt: ({ group, headers }) =>
      deleteAll(headers, { groupId: group.groupId, month: february, records: 'transfers' }),
  },
  {
    change: 'correct an income',
    attempt: ({ group, headers }) =>
      correctIncomes(headers, {
        groupId: group.groupId,
        month: february,
        incomes: [{ memberId: group.mel, incomeCents: 1 }],
      }),
  },
  {
    change: 'correct a category amount',
    attempt: ({ group, headers }) =>
      correctAmount(headers, {
        groupId: group.groupId,
        month: february,
        categoryId: group.rent,
        amountCents: 1,
      }),
  },
];

describe('an archived month', () => {
  it.each(changes)('refuses the Owner to $change, naming the month', async ({ attempt }) => {
    const archived = await archivedFebruary();
    const before = await februaryOf(archived);

    await expect(attempt(archived)).resolves.toStrictEqual({
      outcome: 'archived',
      month: february,
    });

    await expect(februaryOf(archived)).resolves.toStrictEqual(before);
  });

  it('keeps its figures through every change from the Current Period on', async () => {
    const archived = await archivedFebruary();
    const { group, headers } = archived;
    const { groupId, mel, rent } = group;
    const before = await februaryOf(archived);
    const category = food(group);

    await changeIncomes(headers, {
      groupId,
      month: april,
      incomes: [{ memberId: mel, incomeCents: 1 }],
    });
    await createCategory(headers, category);
    await editCategory(headers, { ...category, categoryId: rent, name: 'Flat rent' });
    await deleteCategory(headers, { groupId, month: april, categoryId: category.categoryId });

    await expect(februaryOf(archived)).resolves.toStrictEqual(before);
  });

  it('keeps its figures when a Member leaves and joins again', async () => {
    const archived = await archivedFebruary();
    const { group, headers } = archived;
    const { groupId, mel } = group;
    const figures = async () => (await februaryOf(archived))?.budget.results;
    const before = await figures();

    await confirmRemoval(headers, { groupId, memberId: mel });
    await expect(figures()).resolves.toStrictEqual(before);
    await rejoin(group, 1);

    await expect(figures()).resolves.toStrictEqual(before);
  });
});
