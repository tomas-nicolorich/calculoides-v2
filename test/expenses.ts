// What database tests of Expenses share. Import it only from them: it loads the
// app, which reads its settings on import. Their Group is the one of
// rent-flat.ts, opened so that its months run from February to their today.
import { randomUUID } from 'node:crypto';
import { listExpenses, type ExpenseQuery } from '../src/server/expense-list.ts';
import { openGroup } from '../src/server/groups.ts';
import { rentFlat } from './rent-flat.ts';

export async function openFlat({ withOtto = false } = {}) {
  const group = await rentFlat({ withOtto });
  await openGroup(group.people.Owner.headers, group.groupId);
  return group;
}

type Flat = Awaited<ReturnType<typeof openFlat>>;

/** What the dialog sends for a new Expense that Mel paid, unless a test says otherwise. */
export function bill({ groupId, mel, rent }: Flat) {
  return {
    groupId,
    expenseId: randomUUID(),
    description: 'Rent for April',
    amountCents: 90_000,
    date: '2026-04-10',
    categoryId: rent,
    payerId: mel,
  };
}

/**
 * The Expenses page as a Member gets it: the Owner's, for April and unfiltered,
 * unless a test says otherwise.
 */
export async function expensesPage(
  { groupId, people }: Flat,
  query: Partial<ExpenseQuery> = {},
  asking: 'Owner' | 'Member' = 'Owner',
) {
  const page = await listExpenses(people[asking].headers, {
    groupId,
    month: '2026-04-01',
    memberId: null,
    categoryId: null,
    from: null,
    to: null,
    page: 1,
    ...query,
  });
  if (page === null) {
    throw new Error('A Member gets the page.');
  }
  return page;
}

/** Each listed Expense as date, description and amount. */
export async function listed(group: Flat, query: Partial<ExpenseQuery> = {}) {
  const { expenses } = await expensesPage(group, query);
  return expenses.map(({ date, description, amountCents }) => [date, description, amountCents]);
}
