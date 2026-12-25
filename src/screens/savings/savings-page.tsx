// The Savings Goals of a Group. They have no month selector: they are worked out
// with the Current Period, whichever month is on screen elsewhere.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { currentMonth } from '../../calendar/today.ts';
import { NoAccess } from '../groups/no-access.tsx';
import { groupQuery } from '../groups/queries.ts';
import { monthBudgetQuery, type Budget } from '../month/queries.ts';
import { AddButton } from '../ui/add-button.tsx';
import { Alert } from '../ui/alert.tsx';
import { LoadError } from '../ui/load-error.tsx';
import { ReloadButton } from '../ui/reload-button.tsx';
import { useOpening } from '../use-opening.ts';
import { DeleteGoalDialog } from './delete-goal-dialog.tsx';
import { GoalDialog } from './goal-dialog.tsx';
import { GoalList, GoalListSkeleton, NoGoals } from './goal-list.tsx';
import { goalsQuery, type Goal } from './queries.ts';

// The extra room below, on phones, keeps the round add button off the last card.
const pageClass = 'p-4 pb-20 md:p-8 max-w-6xl mx-auto space-y-8';

/**
 * A month with what it holds. When the month turns, the one before stays, with
 * its own name, until the new one has loaded: without it the cards would go, and
 * with them what is being adjusted.
 */
function useLoadedBudget(groupId: string, month: string) {
  const query = useQuery(monthBudgetQuery(groupId, month));
  const [last, setLast] = useState<{ month: string; budget: Budget } | null>(null);
  const { data } = query;
  if (data !== undefined && data !== null && data !== last?.budget) {
    setLast({ month, budget: data });
  }
  return { query, shown: data === undefined ? last : data && { month, budget: data } };
}

/** The goals, and the Current Period that their figures come from. */
function useSavings(groupId: string) {
  const group = useQuery(groupQuery(groupId));
  const month = group.data?.currentMonth ?? currentMonth();
  const { query: budget, shown } = useLoadedBudget(groupId, month);
  const goals = useQuery(goalsQuery(groupId));
  const queries = [group, budget, goals];
  const failed = queries.filter((query) => query.isError);
  return {
    month,
    /** The month whose figures are on screen. */
    shown,
    goals: goals.data,
    /** Not a Member of the Group, or there is no such Group. */
    noAccess: queries.some((query) => query.data === null),
    hasFailed: failed.length > 0,
    retry: () => {
      for (const query of failed) {
        void query.refetch();
      }
    },
  };
}

function Header({ groupId, onAdd }: { groupId: string; onAdd: () => void }): ReactElement {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Savings Goals
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Plan and track your Group’s Savings Goals
        </p>
      </div>
      <div className="flex items-center gap-2">
        <ReloadButton queryKey={groupQuery(groupId).queryKey} />
        <AddButton label="Add Savings Goal" onClick={onAdd} />
      </div>
    </header>
  );
}

export function SavingsPage({ groupId }: { groupId: string }): ReactElement {
  const { month, shown, goals, noAccess, hasFailed, retry } = useSavings(groupId);
  const form = useOpening<{ goalId: string; goal: Goal | null }>();
  const deletion = useOpening<Goal>();
  // The name of a goal that was gone when its Contributions were saved.
  const [gone, setGone] = useState<string | null>(null);

  function add(): void {
    form.show({ goalId: crypto.randomUUID(), goal: null });
  }

  if (noAccess) {
    return (
      <div className={pageClass}>
        <NoAccess />
      </div>
    );
  }

  const loaded = shown !== null && goals !== undefined && goals !== null;

  return (
    <div className={pageClass}>
      <Header groupId={groupId} onAdd={add} />
      {hasFailed && (
        <LoadError message="Couldn't load the Savings Goals." stale={loaded} onRetry={retry} />
      )}
      {gone !== null && (
        <Alert
          action={{
            label: 'Dismiss',
            onClick: () => {
              setGone(null);
            },
          }}
        >
          {`"${gone}" was deleted, so its Contributions weren't saved.`}
        </Alert>
      )}
      {!loaded && !hasFailed && <GoalListSkeleton />}
      {/* Never beside a failed load, which can't say that there are none. */}
      {loaded && goals.length === 0 && !hasFailed && <NoGoals onAdd={add} />}
      {loaded && goals.length > 0 && (
        <GoalList
          groupId={groupId}
          goals={goals}
          budget={shown.budget}
          currentMonth={shown.month}
          onEdit={(goal) => {
            form.show({ goalId: goal.id, goal });
          }}
          onDelete={deletion.show}
          onGone={setGone}
        />
      )}
      {form.shown !== null && (
        <GoalDialog
          key={form.opening}
          open={form.open}
          groupId={groupId}
          goalId={form.shown.goalId}
          goal={form.shown.goal}
          currentMonth={month}
          onClose={form.close}
        />
      )}
      {deletion.shown !== null && (
        <DeleteGoalDialog
          key={deletion.opening}
          open={deletion.open}
          groupId={groupId}
          goal={deletion.shown}
          onClose={deletion.close}
        />
      )}
    </div>
  );
}
