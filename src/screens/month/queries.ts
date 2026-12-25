// What screens load about one month of a Group. The keys hold the Group and the
// month, so that one's figures never show under another's, and they are under the
// Group's key, so that a save and the Reload button load them again. A section of
// its own gets a query of its own here, under `monthKey`.
import { queryOptions } from '@tanstack/react-query';
import { fetchFullMonth } from '../../server/history.functions.ts';
import { fetchMonthBudget, fetchMonthMembers } from '../../server/months.functions.ts';
import { groupsKey } from '../groups/queries.ts';

/**
 * What the month on screen takes: everything, the Owner's corrections, or
 * nothing. `null` for a past month until the Group's months are known.
 */
export type MonthState = 'current' | 'past-open' | 'archived' | null;

/** What `monthBudgetQuery` loads of a month that the User can see. */
export type Budget = NonNullable<Awaited<ReturnType<typeof fetchMonthBudget>>>;
export type Category = Budget['categories'][number];
export type Member = Budget['members'][number];
/** What `fullMonthQuery` loads of a month that the Group has. */
export type FullMonth = NonNullable<Awaited<ReturnType<typeof fetchFullMonth>>>;

/** Everything about one month, like `2026-03-01`, is under this key. */
function monthKey(groupId: string, month: string) {
  return [...groupsKey, groupId, 'months', month] as const;
}

/** Who the month counts, with their incomes. */
export function monthMembersQuery(groupId: string, month: string) {
  return queryOptions({
    queryKey: [...monthKey(groupId, month), 'members'],
    queryFn: () => fetchMonthMembers({ data: { groupId, month } }),
  });
}

/** The month's budget with all its records, from one state, for its History page. */
export function fullMonthQuery(groupId: string, month: string) {
  return queryOptions({
    queryKey: [...monthKey(groupId, month), 'full'],
    queryFn: () => fetchFullMonth({ data: { groupId, month } }),
  });
}

/** Everything the month holds, as the calculations take it. */
export function monthBudgetQuery(groupId: string, month: string) {
  return queryOptions({
    queryKey: [...monthKey(groupId, month), 'budget'],
    queryFn: () => fetchMonthBudget({ data: { groupId, month } }),
  });
}
