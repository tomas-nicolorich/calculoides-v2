import { queryOptions } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { fetchGroup, fetchMyGroups } from '../../server/groups.functions.ts';

/** Everything about Groups is under this key, so a save can reload all of it. */
export const groupsKey = ['groups'] as const;

export async function reloadGroups(queryClient: QueryClient): Promise<void> {
  // A load that started before the save would miss it.
  await queryClient.cancelQueries({ queryKey: groupsKey });
  await queryClient.invalidateQueries({ queryKey: groupsKey });
}

export const myGroupsQuery = queryOptions({
  queryKey: groupsKey,
  queryFn: () => fetchMyGroups(),
});

/** What `groupQuery` loads of a Group the User is a Member of. */
export type OpenedGroup = NonNullable<Awaited<ReturnType<typeof fetchGroup>>>;

/** One Group, under its own key, so that it never shows under another's address. */
export function groupQuery(groupId: string) {
  return queryOptions({
    queryKey: [...groupsKey, groupId],
    queryFn: () => fetchGroup({ data: { groupId } }),
  });
}
