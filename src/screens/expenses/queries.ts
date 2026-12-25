// What screens load about Expenses. The key is under the Group's, so that a save
// and the Reload button load it again, and it holds everything that was asked
// for, so that one month's Expenses never show under another's name.
import { queryOptions } from '@tanstack/react-query';
import { fetchExpenses } from '../../server/expenses.functions.ts';
import { groupsKey } from '../groups/queries.ts';
import type { RecordFilters } from '../records/record-search.ts';

export type ExpensePage = NonNullable<Awaited<ReturnType<typeof fetchExpenses>>>;
export type ListedExpense = ExpensePage['expenses'][number];

interface Asked extends RecordFilters {
  month: string;
  page: number;
}

export function expensesQuery(groupId: string, asked: Asked) {
  return queryOptions({
    queryKey: [...groupsKey, groupId, 'expenses', asked],
    queryFn: () => fetchExpenses({ data: { groupId, ...asked } }),
  });
}

/** The first page of a month, unfiltered: the dashboard takes the latest from it. */
export function monthExpensesQuery(groupId: string, month: string) {
  const unfiltered = { memberId: null, categoryId: null, from: null, to: null };
  return expensesQuery(groupId, { month, page: 1, ...unfiltered });
}
