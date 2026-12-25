// The save behind "Leave Group", and what the dialog says after it.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { monthName } from '../../calendar/months.ts';
import { submitDeparture } from '../../server/members.functions.ts';
import { reloadGroups } from '../groups/queries.ts';
import { useForgetGroup } from '../groups/use-forget-group.ts';

type Outcome = Awaited<ReturnType<typeof submitDeparture>>['outcome'];

/** What to say after an answer that leaves the User in the Group. */
const blocked: Partial<Record<Outcome, string>> = {
  'not-a-member': 'That Member is no longer in this Group. Choose someone else.',
  'needs-next-owner': 'You are now the Owner of this Group. Choose who takes over.',
  'last-member': "You are the last Member, so you can't leave.",
};

interface Sent {
  /** The month the dialog says they still count in. */
  month: string;
  /** Only from an Owner. */
  nextOwnerId: string | undefined;
}

/** Leaves the Group, and then lands on My Groups without it. */
export function useDeparture(groupId: string): {
  leave: (sent: Sent) => void;
  pending: boolean;
  /** That month is over, so the button stays disabled. */
  ended: boolean;
  failure: string | null;
} {
  const queryClient = useQueryClient();
  const forgetGroup = useForgetGroup();
  const mutation = useMutation({
    mutationFn: (sent: Sent) => submitDeparture({ data: { groupId, ...sent } }),
    onSuccess: async ({ outcome }) => {
      // Refused: they aren't in the Group any more, which is what they asked for.
      if (outcome === 'done' || outcome === 'refused') {
        await forgetGroup(groupId);
        return;
      }
      await reloadGroups(queryClient);
    },
  });

  const { data } = mutation;
  let failure: string | null = null;
  if (mutation.isError) {
    failure = "We couldn't confirm that you left the Group. Try again.";
  } else if (data?.outcome === 'ended') {
    failure = `${monthName(data.month)} has ended, so you didn't leave the Group.`;
  } else if (data !== undefined) {
    failure = blocked[data.outcome] ?? null;
  }
  return {
    leave: mutation.mutate,
    pending: mutation.isPending,
    ended: data?.outcome === 'ended',
    failure,
  };
}
