import { queryOptions } from '@tanstack/react-query';
import { fetchGroup, fetchMyGroups } from '../../server/groups.functions.ts';

/** Everything about Groups is under this key, so a save can reload all of it. */
export const groupsKey = ['groups'] as const;

export const myGroupsQuery = queryOptions({
  queryKey: groupsKey,
  queryFn: () => fetchMyGroups(),
});

/** One Group, under its own key, so that it never shows under another's address. */
export function groupQuery(groupId: string) {
  return queryOptions({
    queryKey: [...groupsKey, groupId],
    queryFn: () => fetchGroup({ data: { groupId } }),
  });
}
