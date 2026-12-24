// The save behind "Leave Group", and what the dialog says after it.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { submitDeparture } from '../../server/members.functions.ts';
import { reloadGroups } from '../groups/queries.ts';
import { useForgetGroup } from '../groups/use-forget-group.ts';

type Outcome = Awaited<ReturnType<typeof submitDeparture>>['outcome'];

/** What to say after an answer that leaves the User in the Group. */
const blocked: Partial<Record<Outcome, string>> = {
  'not-a-member': 'That person is no longer a Member of this Group. Choose someone else.',
  'needs-next-owner': 'You are now the Owner of this Group. Choose who takes over.',
  'last-member': "You are the last Member, so you can't leave.",
};

/** Leaves the Group, and then lands on My Groups without it. */
export function useDeparture(groupId: string): {
  leave: (nextOwnerId: string | undefined) => void;
  pending: boolean;
  failure: string | null;
} {
  const queryClient = useQueryClient();
  const forgetGroup = useForgetGroup();
  const mutation = useMutation({
    mutationFn: (nextOwnerId: string | undefined) =>
      submitDeparture({ data: { groupId, nextOwnerId } }),
    onSuccess: async ({ outcome }) => {
      // Refused: they aren't in the Group any more, which is what they asked for.
      if (outcome === 'done' || outcome === 'refused') {
        await forgetGroup(groupId);
        return;
      }
      await reloadGroups(queryClient);
    },
  });

  let failure: string | null = null;
  if (mutation.isError) {
    failure = "We couldn't confirm that you left the Group. Try again.";
  } else if (mutation.data !== undefined) {
    failure = blocked[mutation.data.outcome] ?? null;
  }
  return { leave: mutation.mutate, pending: mutation.isPending, failure };
}
