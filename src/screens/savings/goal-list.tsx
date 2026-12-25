// The Group's Savings Goals as cards, their skeleton, and what shows without any.
import type { ReactElement } from 'react';
import type { Budget } from '../month/queries.ts';
import { Button } from '../ui/button.tsx';
import { Card } from '../ui/card.tsx';
import { cn } from '../ui/cn.ts';
import { Skeleton } from '../ui/skeleton.tsx';
import { GoalCard } from './goal-card.tsx';
import type { Goal } from './queries.ts';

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
  goals,
  budget,
  currentMonth,
  onEdit,
  onDelete,
}: {
  goals: Goal[];
  /** The Current Period, whose incomes split the Contributions. */
  budget: Budget;
  currentMonth: string;
  onEdit: (goal: Goal) => void;
  /** Offered to the Owner only. */
  onDelete: (goal: Goal) => void;
}): ReactElement {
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
        {goals.map((goal) => (
          <GoalCard
            key={goal.id}
            goal={goal}
            members={budget.members}
            currentMonth={currentMonth}
            onEdit={() => {
              onEdit(goal);
            }}
            onDelete={
              budget.role === 'owner'
                ? () => {
                    onDelete(goal);
                  }
                : undefined
            }
          />
        ))}
      </div>
    </section>
  );
}
