// A card's Contributions: as saved, with the way into Adjust, or in Adjust.
import type { ReactElement } from 'react';
import { membersOverCeiling } from '../../calculations/savings.ts';
import { Button } from '../ui/button.tsx';
import { AdjustContributions, type AdjustProps } from './adjust-contributions.tsx';
import { Amount, Contributions } from './contributions.tsx';
import { viewOf } from './goal-view.ts';

export function GoalContributions({
  isAdjusting,
  onAdjust,
  ...adjusting
}: AdjustProps & { isAdjusting: boolean; onAdjust: () => void }): ReactElement {
  const { goal, budget, currentMonth, others } = adjusting;
  const { rows, total, forecast, contributions } = viewOf(goal, budget.members, currentMonth);
  // A reached goal asks for nothing, so there is nothing to adjust.
  const isReached = forecast.status === 'reached';

  if (isAdjusting && !isReached) {
    return <AdjustContributions {...adjusting} />;
  }
  return (
    <Contributions
      goalName={goal.name}
      rows={rows}
      total={total}
      over={membersOverCeiling([...others, contributions], budget)}
      currentMonth={currentMonth}
      action={
        !isReached && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-[11px] text-brand-balance hover:bg-brand-balance/10 dark:hover:bg-brand-balance/20"
            onClick={onAdjust}
          >
            Adjust
          </Button>
        )
      }
      renderAmount={(row) => <Amount {...row} />}
    />
  );
}
