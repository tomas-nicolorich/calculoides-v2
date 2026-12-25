// The save of something the Owner does to the Group or to who is in it.
import { monthRefusal } from '../month/month-refusal.ts';
import { useSave } from '../use-save.ts';

type Outcome =
  | { outcome: 'done' | 'not-a-member' }
  | { outcome: 'ended'; month: string }
  | { outcome: 'refused'; role: 'owner' | 'member' | null };

function explain(result: Outcome): string {
  return result.outcome === 'refused' || result.outcome === 'ended'
    ? monthRefusal(result)
    : 'That Member is no longer in this Group.';
}

export function useGroupSave<Input>(
  send: (input: Input) => Promise<Outcome>,
  onDone: () => void,
): {
  save: (input: Input) => void;
  pending: boolean;
  /** The permission is gone or the month is over, so trying again is pointless. */
  refused: boolean;
  failure: string | null;
} {
  const { save, pending, blocked, failure } = useSave(send, { onDone, explain });
  return { save, pending, refused: blocked, failure };
}
