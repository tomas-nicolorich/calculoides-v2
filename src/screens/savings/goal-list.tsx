// The Group's Savings Goals as cards, their skeleton, and what shows without any.
import type { ReactElement } from 'react';
import type { Budget } from '../month/queries.ts';
import { Button } from '../ui/button.tsx';
import { Card } from '../ui/card.tsx';
import { cn } from '../ui/cn.ts';
import { Skeleton } from '../ui/skeleton.tsx';
import { GoalCard } from './goal-card.tsx';
import { GoalContributions } from './goal-contributions.tsx';
import { viewOf } from './goal-view.ts';
import type { Goal } from './queries.ts';
import type { Adjusting } from './adjusting.tsx';

export function GoalListSkeleton(): ReactElement {
  return (
    <div aria-hidden="true" data-testid="savings-skeleton" className="grid gap-6 md:grid-cols-2">
      {['first', 'second'].map((card) => (
        <Card key={card} className="space-y-4">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-2 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-24 w-full" />
        </Card>
      ))}
    </div>
  );
}

export function NoGoals({ onAdd }: { onAdd: () => void }): ReactElement {
  return (
    <Card className="flex flex-col items-center gap-3 py-10 text-center">
      <p className="text-sm text-slate-400">No Savings Goals found.</p>
      <Button variant="outline" size="sm" onClick={onAdd}>
        Add your first Savings Goal
      </Button>
    </Card>
  );
}

export function GoalList({
  groupId,
  goals,
  budget,
  currentMonth,
  onEdit,
  onDelete,
  adjusting,
}: {
  groupId: string;
  goals: Goal[];
  /** The Current Period, whose incomes split the Contributions. */
  budget: Budget;
  currentMonth: string;
  onEdit: (goal: Goal) => void;
  /** Offered to the Owner only. */
  onDelete: (goal: Goal) => void;
  adjusting: Adjusting;
}): ReactElement {
  const cards = goals.map((goal) => ({ goal, view: viewOf(goal, budget.members, currentMonth) }));

  return (
    <section aria-labelledby="current-goals" className="space-y-4">
      <h2
        id="current-goals"
        className="text-xl font-semibold tracking-tight text-slate-800 dark:text-slate-200"
      >
        Current Savings Goals
      </h2>
      {/* The one column is as wide as the page, not as the longest name. */}
      <div
        className={cn('grid grid-cols-1 items-start gap-6', goals.length > 1 && 'md:grid-cols-2')}
      >
        {cards.map(({ goal, view }) => (
          <GoalCard
            key={goal.id}
            goal={goal}
            forecast={view.forecast}
            onEdit={() => {
              // A goal's form and its Adjust are never both at work.
              adjusting.end(goal.id);
              onEdit(goal);
            }}
            onDelete={
              budget.role === 'owner'
                ? () => {
                    onDelete(goal);
                  }
                : undefined
            }
          >
            <GoalContributions
              groupId={groupId}
              goal={goal}
              view={view}
              budget={budget}
              currentMonth={currentMonth}
              others={cards
                .filter((card) => card.goal !== goal)
                .map((card) => card.view.contributions)}
              saveKey={adjusting.saveKeyOf(goal.id)}
              onAdjust={() => {
                adjusting.start(goal);
              }}
              onAdjustEnd={() => {
                adjusting.end(goal.id);
              }}
            />
          </GoalCard>
        ))}
      </div>
    </section>
  );
}
