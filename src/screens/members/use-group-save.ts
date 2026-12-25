// The save of something the Owner does to the Group or to who is in it.
import { refusedBecause, useSave } from '../use-save.ts';

type Outcome =
  | { outcome: 'done' | 'not-a-member' }
  | { outcome: 'refused'; role: 'owner' | 'member' | null };

function explain(result: Outcome): string {
  return result.outcome === 'refused'
    ? refusedBecause(result.role)
    : 'That Member is no longer in this Group.';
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
  const { save, pending, blocked, failure } = useSave(send, { onDone, explain });
  return { save, pending, refused: blocked, failure };
}
