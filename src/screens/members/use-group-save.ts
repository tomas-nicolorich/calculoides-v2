// The rule for saving something about a Group (see "Loading and saving" in the spec).
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { reloadGroups } from '../groups/queries.ts';

type Outcome =
  | { outcome: 'done' | 'not-a-member' }
  | { outcome: 'refused'; role: 'owner' | 'member' | null };

/** For a save whose answer never came. */
export const unconfirmedSave = "We couldn't confirm that this was saved. Try again.";

/** Why a save that only the Owner is offered was refused, by what the User still is. */
export function refusedBecause(role: 'owner' | 'member' | null): string {
  return role === null
    ? "You are no longer a Member of this Group, so this wasn't saved."
    : "You are no longer the Owner of this Group, so this wasn't saved.";
}

function failureOf(result: Outcome | undefined, lost: boolean): string | null {
  if (lost) {
    return unconfirmedSave;
  }
  if (result?.outcome === 'not-a-member') {
    return 'That person is no longer a Member of this Group.';
  }
  return result?.outcome === 'refused' ? refusedBecause(result.role) : null;
}

export function useGroupSave<Input>(
  send: (input: Input) => Promise<Outcome>,
  onDone: () => void,
): {
  save: (input: Input) => void;
  pending: boolean;
  /** The permission is gone, so trying again is pointless. */
  refused: boolean;
  failure: string | null;
} {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: send,
    onSuccess: async (result) => {
      // Someone who is no longer a Member would reload into "no access", and
      // lose what they typed.
      if (result.outcome !== 'refused' || result.role !== null) {
        await reloadGroups(queryClient);
      }
      if (result.outcome === 'done') {
        onDone();
      }
    },
  });

  return {
    save: mutation.mutate,
    pending: mutation.isPending,
    refused: mutation.data?.outcome === 'refused',
    failure: failureOf(mutation.data, mutation.isError),
  };
}
