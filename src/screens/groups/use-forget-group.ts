// What happens on screen when a Group stops being the User's: they deleted it,
// left it, or are no longer in it.
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { groupQuery, groupsKey, myGroupsQuery, reloadGroups } from './queries.ts';

/** Lands on My Groups, without the Group and with nothing of it kept. */
export function useForgetGroup(): (groupId: string) => Promise<void> {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async (groupId) => {
    await queryClient.cancelQueries({ queryKey: groupsKey });
    queryClient.setQueryData(myGroupsQuery.queryKey, (groups) =>
      groups?.filter((group) => group.id !== groupId),
    );
    await navigate({ to: '/groups', replace: true });
    // Only now, or the page of the Group would load it again on its way out.
    queryClient.removeQueries({ queryKey: groupQuery(groupId).queryKey });
    await reloadGroups(queryClient);
  };
}
