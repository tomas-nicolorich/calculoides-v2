// An Expense and a Transfer in a category that a test deletes. Import it only from
// database tests: it loads the app, which reads its settings on import.
import { eq } from 'drizzle-orm';
import { database } from '../src/database/database.ts';
import { expenses, transfers } from '../src/database/schema.ts';
import { createExpense } from '../src/server/expenses.ts';
import { createTransfer } from '../src/server/transfers.ts';
import type { flatWithSubset } from './categories.ts';
import { bill } from './expenses.ts';
import { move } from './transfers.ts';

type Flat = Awaited<ReturnType<typeof flatWithSubset>>;

interface Added {
  /** Food, unless a test says otherwise. */
  categoryId?: string;
  date?: string;
  as?: 'Owner' | 'Member';
}

/** The two kinds of record, dated 10 April unless a test says otherwise. */
export const records = [
  {
    name: 'an Expense',
    table: 'expenses',
    add: (
      group: Flat,
      { categoryId = group.food, date = '2026-04-10', as = 'Owner' }: Added = {},
    ) => createExpense(group.people[as].headers, { ...bill(group), categoryId, date }),
    stored: ({ groupId }: Flat) => database.$count(expenses, eq(expenses.groupId, groupId)),
  },
  {
    name: 'a Transfer',
    table: 'transfers',
    add: (
      group: Flat,
      { categoryId = group.food, date = '2026-04-10', as = 'Owner' }: Added = {},
    ) => createTransfer(group.people[as].headers, { ...move(group), categoryId, date }),
    stored: ({ groupId }: Flat) => database.$count(transfers, eq(transfers.groupId, groupId)),
  },
];
