import { queryOptions } from '@tanstack/react-query';
import { fetchInvitations } from '../../server/invitations.functions.ts';
import { fetchDepartureBalances, fetchMembersPage } from '../../server/members.functions.ts';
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

/**
 * A Member's balances, loaded afresh each time a dialog opens. Not under the
 * Group's key: once the Member is gone there is nothing to reload, and the
 * closing dialog keeps what it shows.
 */
export function departureQuery(groupId: string, memberId: string) {
  return queryOptions({
    queryKey: ['departure', groupId, memberId],
    queryFn: () => fetchDepartureBalances({ data: { groupId, memberId } }),
    staleTime: 0,
    gcTime: 0,
  });
}

/** Under the Group's key, so that a save about the Group reloads it. */
export function membersQuery(groupId: string) {
  return queryOptions({
    queryKey: [...groupsKey, groupId, 'members'],
    queryFn: () => fetchMembersPage({ data: { groupId } }),
  });
}
