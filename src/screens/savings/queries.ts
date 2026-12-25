// A Group's Savings Goals, under the Group's key, so that a save and the Reload
// button load them again.
import { queryOptions } from '@tanstack/react-query';
import { fetchGoals } from '../../server/savings.functions.ts';
import { groupQuery } from '../groups/queries.ts';

export type Goal = NonNullable<Awaited<ReturnType<typeof fetchGoals>>>[number];

/** Names a save of one goal's Contributions while it is on its way. */
export const contributionsSaveKey = (goalId: string) => ['contributions', goalId] as const;

export function goalsQuery(groupId: string) {
  return queryOptions({
    queryKey: [...groupQuery(groupId).queryKey, 'savings'],
    queryFn: () => fetchGoals({ data: { groupId } }),
  });
}
