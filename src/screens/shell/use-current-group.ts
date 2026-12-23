import { useQuery } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { myGroupsQuery } from '../groups/queries.ts';

/**
 * The ID of the Group the User is inside, if any. An address of a Group that
 * turns out not to be theirs counts as outside.
 */
export function useCurrentGroupId(): string | null {
  const { data: groups } = useQuery(myGroupsQuery);
  const { groupId } = useParams({ strict: false });
  if (groupId === undefined || groups?.every((group) => group.id !== groupId) === true) {
    return null;
  }
  return groupId;
}
