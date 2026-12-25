// A card's Contributions: as saved, with the way into Adjust, or in Adjust.
import type { ReactElement } from 'react';
import { membersOverCeiling } from '../../calculations/savings.ts';
import { Button } from '../ui/button.tsx';
import { cn } from '../ui/cn.ts';
import { AdjustContributions, type AdjustProps } from './adjust-contributions.tsx';
import { Amount, blueGhostClass, Contributions } from './contributions.tsx';
import { viewOf } from './goal-view.ts';

export function GoalContributions({
  saveKey,
  onAdjust,
  ...adjusting
}: Omit<AdjustProps, 'saveKey'> & {
  /** There while the goal is in Adjust. */
  saveKey: AdjustProps['saveKey'] | undefined;
  onAdjust: () => void;
}): ReactElement {
  const { goal, budget, currentMonth, others } = adjusting;

  if (saveKey !== undefined) {
    return <AdjustContributions {...adjusting} saveKey={saveKey} />;
  }
  const { rows, total, forecast, contributions } = viewOf(goal, budget.members, currentMonth);
  return (
    <Contributions
      goalName={goal.name}
      rows={rows}
      total={total}
      over={membersOverCeiling([...others, contributions], budget)}
      currentMonth={currentMonth}
      action={
        // A reached goal asks for nothing, so there is nothing to adjust.
        forecast.status !== 'reached' && (
          <Button
            variant="ghost"
            size="sm"
            className={cn('h-6 px-2 text-[11px]', blueGhostClass)}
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
