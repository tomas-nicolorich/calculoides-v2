// Which goals are in Adjust, which can be several, and what to say when one of
// them ends without the User: its goal was reached or deleted meanwhile.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { useMutationState, type MutationKey, type MutationStatus } from '@tanstack/react-query';
import type { Budget } from '../month/queries.ts';
import { Alert } from '../ui/alert.tsx';
import { viewOf } from './goal-view.ts';
import { contributionsSaveKey, type Goal } from './queries.ts';

/** One goal's Adjust, from the press on Adjust to its end. */
interface Session {
  /** Tells its saves from those of an Adjust that ended before. */
  saveKey: MutationKey;
  name: string;
}

export interface Adjusting {
  /** The key to save under, or `undefined` for a goal that isn't in Adjust. */
  saveKeyOf: (goalId: string) => MutationKey | undefined;
  start: (goal: Goal) => void;
  /** Saved, cancelled or left for the goal's form: there is nothing to say. */
  end: (goalId: string) => void;
}

/** What is loaded, to hold each open Adjust against. */
interface Loaded {
  goals: Goal[];
  budget: Budget;
  month: string;
}

/** Why a goal's Adjust can't go on, or `null` while it can. */
function whyOver(
  goalId: string,
  { name }: Session,
  { goals, budget, month }: Loaded,
  lastSave: MutationStatus | undefined,
): string | null {
  // A save on its way ends Adjust itself, or leaves it with what went wrong.
  if (lastSave === 'pending') {
    return null;
  }
  const goal = goals.find((found) => found.id === goalId);
  if (goal === undefined) {
    return `"${name}" was deleted, so its Contributions weren't saved.`;
  }
  // After a lost answer nobody knows that nothing was saved: Adjust says so.
  const isReached = viewOf(goal, budget.members, month).forecast.status === 'reached';
  return isReached && lastSave !== 'error'
    ? `"${goal.name}" has been reached, so its Contributions weren't saved.`
    : null;
}

const without = <Value,>(map: ReadonlyMap<string, Value>, goalIds: readonly string[]) =>
  new Map([...map].filter(([id]) => !goalIds.includes(id)));

/** What ended without the User asking for it. */
export function Notices({
  notices,
  onDismiss,
}: {
  /** By goal ID. */
  notices: ReadonlyMap<string, string>;
  onDismiss: (goalId: string) => void;
}): ReactElement[] {
  return [...notices].map(([goalId, message]) => (
    <Alert
      key={goalId}
      action={{
        label: 'Dismiss',
        onClick: () => {
          onDismiss(goalId);
        },
      }}
    >
      {message}
    </Alert>
  ));
}

export function useAdjusting(
  loaded: Loaded | null,
  /** The goal whose Delete dialog is open: what it does is not news. */
  deletingId: string | undefined,
): Adjusting & {
  /** What to tell the User, by goal ID. */
  notices: ReadonlyMap<string, string>;
  dismiss: (goalId: string) => void;
} {
  const [sessions, setSessions] = useState<ReadonlyMap<string, Session>>(() => new Map());
  const [notices, setNotices] = useState<ReadonlyMap<string, string>>(() => new Map());
  const saves = useMutationState({
    filters: { mutationKey: contributionsSaveKey() },
    select: ({ options, state }) => ({ key: options.mutationKey, status: state.status }),
  });

  const over = [...sessions].flatMap(([goalId, session]) => {
    if (loaded === null || goalId === deletingId) {
      return [];
    }
    // Each save gets the session's own key, so its last part finds them.
    const lastSave = saves.findLast(({ key }) => key?.at(-1) === session.saveKey.at(-1));
    const why = whyOver(goalId, session, loaded, lastSave?.status);
    return why === null ? [] : [[goalId, why] as const];
  });
  // Set while rendering, so that no Adjust is ever drawn past its end.
  if (over.length > 0) {
    const ids = over.map(([id]) => id);
    setSessions((before) => without(before, ids));
    setNotices((before) => new Map([...before, ...over]));
  }

  return {
    saveKeyOf: (goalId) => sessions.get(goalId)?.saveKey,
    start: ({ id, name }) => {
      const saveKey = [...contributionsSaveKey(id), crypto.randomUUID()];
      setSessions((before) => new Map(before).set(id, { saveKey, name }));
      setNotices((before) => without(before, [id]));
    },
    end: (goalId) => {
      setSessions((before) => without(before, [goalId]));
    },
    notices,
    dismiss: (goalId) => {
      setNotices((before) => without(before, [goalId]));
    },
  };
}
