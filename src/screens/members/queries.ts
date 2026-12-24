import { queryOptions } from '@tanstack/react-query';
import { fetchInvitations } from '../../server/invitations.functions.ts';
import { fetchMembersPage } from '../../server/members.functions.ts';
import { groupsKey } from '../groups/queries.ts';

export type MembersPageData = NonNullable<Awaited<ReturnType<typeof fetchMembersPage>>>;

export type ListedInvitation = NonNullable<Awaited<ReturnType<typeof fetchInvitations>>>[number];

/** Only the Owner is answered. Under the Group's key, like the Members. */
export function invitationsQuery(groupId: string) {
  return queryOptions({
    queryKey: [...groupsKey, groupId, 'invitations'],
    queryFn: () => fetchInvitations({ data: { groupId } }),
  });
}

/** Under the Group's key, so that a save about the Group reloads it. */
export function membersQuery(groupId: string) {
  return queryOptions({
    queryKey: [...groupsKey, groupId, 'members'],
    queryFn: () => fetchMembersPage({ data: { groupId } }),
  });
}
