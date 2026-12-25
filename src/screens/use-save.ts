// The one rule every save follows (see "Loading and saving" in the spec): nothing
// shows before the server confirms it, a save that didn't work leaves its form as
// it was, and what the Group's screens show is loaded again after an answer.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { MutationKey } from '@tanstack/react-query';
import { reloadGroups } from './groups/queries.ts';
import { unconfirmedSave } from './submission.ts';

type Role = 'owner' | 'member';

/** What a server function answers: `done`, or why it didn't do it. */
interface Answer {
  outcome: string;
  /** With `refused`: what the User still is in the Group. */
  role?: Role | null;
}

/**
 * After these, trying again is pointless: the permission, the month or the record
 * is gone or over, or the record is there already.
 */
const final = new Set([
  'refused',
  'archived',
  'missing',
  'ended',
  'deleted',
  'recorded',
  'not-ended',
  'not-archived',
]);

/** Why a save that only the Owner is offered was refused, by what the User still is. */
export function refusedBecause(role: Role | null): string {
  return role === null
    ? "You are no longer a Member of this Group, so this wasn't saved."
    : "You are no longer the Owner of this Group, so this wasn't saved.";
}

export function useSave<Input, Result extends Answer>(
  send: (input: Input) => Promise<Result>,
  {
    onDone,
    explain,
    key,
  }: {
    /** For a screen that has to know, outside this form, that the save is on its way. */
    key?: MutationKey;
    /** After a save, once the Group's data is loaded again. */
    onDone: () => void;
    /** What to say after an answer other than `done`. */
    explain: (result: Result) => string | null;
  },
): {
  save: (input: Input) => void;
  /** The button says "Saving…" and can't be pressed. */
  pending: boolean;
  /** The button stays disabled. */
  blocked: boolean;
  failure: string | null;
} {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    ...(key !== undefined && { mutationKey: key }),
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
  const { data } = mutation;

  let failure: string | null = null;
  if (mutation.isError) {
    failure = unconfirmedSave;
  } else if (data !== undefined && data.outcome !== 'done') {
    failure = explain(data);
  }

  return {
    save: mutation.mutate,
    pending: mutation.isPending,
    blocked: data !== undefined && final.has(data.outcome),
    failure,
  };
}
