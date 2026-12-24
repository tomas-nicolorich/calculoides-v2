import { queryOptions } from '@tanstack/react-query';
import { fetchMembersPage } from '../../server/members.functions.ts';
import { groupsKey } from '../groups/queries.ts';

export type MembersPageData = NonNullable<Awaited<ReturnType<typeof fetchMembersPage>>>;

/** Under the Group's key, so that a save about the Group reloads it. */
export function membersQuery(groupId: string) {
  return queryOptions({
    queryKey: [...groupsKey, groupId, 'members'],
    queryFn: () => fetchMembersPage({ data: { groupId } }),
  });
}
