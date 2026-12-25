// One Savings Goal: how far it is, when it is due and when it will be reached,
// and what each Member saves toward it.
import type { ReactElement } from 'react';
import { useIsMutating } from '@tanstack/react-query';
import { monthAndYear } from '../../calendar/months.ts';
import { formatMoney } from '../../money/money.ts';
import type { Budget } from '../month/queries.ts';
import { Badge } from '../ui/badge.tsx';
import { Card } from '../ui/card.tsx';
import { CategoryIcon } from '../ui/category-icon.tsx';
import { cn } from '../ui/cn.ts';
import { ProgressMeter } from '../ui/progress-meter.tsx';
import { RowMenu } from '../ui/row-menu.tsx';
import { GoalContributions } from './goal-contributions.tsx';
import { lookOf, viewOf } from './goal-view.ts';
import { contributionsSaveKey, type Goal } from './queries.ts';

const dateClass = 'font-mono text-sm font-semibold tabular-nums';

function Dates({
  targetMonth,
  projected,
  projectedColour,
}: {
  targetMonth: string;
  projected: string;
  projectedColour: string;
}): ReactElement {
  return (
    <dl className="grid grid-cols-2 gap-4 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/50">
      <div>
        <dt className="mb-0.5 font-medium text-slate-500 dark:text-slate-400">Target Date</dt>
        <dd className={cn(dateClass, 'text-slate-700 dark:text-slate-300')}>
          {monthAndYear(targetMonth)}
        </dd>
      </div>
      <div className="text-right">
        <dt className="mb-0.5 font-medium text-slate-500 dark:text-slate-400">Projected Date</dt>
        <dd className={cn(dateClass, projectedColour)}>{projected}</dd>
      </div>
    </dl>
  );
}

export function GoalCard({
  groupId,
  goal,
  budget,
  currentMonth,
  others,
  isAdjusting,
  onAdjust,
  onAdjusted,
  onGone,
  onEdit,
  onDelete,
}: {
  groupId: string;
  goal: Goal;
  /** The Current Period, whose incomes split the Contributions. */
  budget: Budget;
  currentMonth: string;
  /** The Contributions to each other goal, as saved. */
  others: ReadonlyMap<string, number>[];
  isAdjusting: boolean;
  onAdjust: () => void;
  /** Adjust ended, saved or not. */
  onAdjusted: () => void;
  /** Adjust's save found the goal deleted. */
  onGone: (name: string) => void;
  onEdit: () => void;
  /** Left out for someone who isn't the Owner. */
  onDelete?: (() => void) | undefined;
}): ReactElement {
  const { name, icon, targetCents, currentCents, targetMonth } = goal;
  const look = lookOf(viewOf(goal, budget.members, currentMonth).forecast);
  const headingId = `goal-${goal.id}`;
  // Edit would take away Adjust, and with it what a save on its way has to say.
  const isSaving = useIsMutating({ mutationKey: contributionsSaveKey(goal.id) }) > 0;

  return (
    <article aria-labelledby={headingId}>
      <Card hover>
        <div className="flex items-start justify-between gap-2 pb-2">
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <CategoryIcon icon={icon} size="sm" className={cn('h-9 w-9', look.tile)} />
              <h3
                id={headingId}
                title={name}
                className="min-w-0 flex-1 truncate text-lg font-semibold tracking-tight text-slate-900 dark:text-white"
              >
                {name}
              </h3>
            </div>
            <p className="mt-1.5 font-mono text-sm font-semibold tabular-nums text-slate-600 dark:text-slate-300">
              Target {formatMoney(targetCents)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={look.tone} uppercase>
              {look.badge}
            </Badge>
            <RowMenu
              label={`Options for ${name}`}
              onEdit={onEdit}
              onDelete={onDelete}
              isEditShut={isSaving}
            />
          </div>
        </div>
        <div className="mt-1">
          <ProgressMeter
            value={currentCents}
            max={targetCents}
            state={look.meter}
            label={`Saved for ${name}`}
            text={`${formatMoney(currentCents)} / ${formatMoney(targetCents)}`}
            textSide="left"
          />
        </div>
        <div className="mt-4 space-y-4">
          <Dates
            targetMonth={targetMonth}
            projected={look.projected}
            projectedColour={look.projectedColour}
          />
          <GoalContributions
            groupId={groupId}
            goal={goal}
            budget={budget}
            currentMonth={currentMonth}
            others={others}
            isAdjusting={isAdjusting}
            onAdjust={onAdjust}
            onClose={onAdjusted}
            onGone={onGone}
          />
        </div>
      </Card>
    </article>
  );
}
