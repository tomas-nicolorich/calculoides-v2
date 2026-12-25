// A card's Contributions: as saved, with the way into Adjust, or in Adjust.
import type { ReactElement } from 'react';
import { Button } from '../ui/button.tsx';
import { cn } from '../ui/cn.ts';
import { AdjustContributions, type AdjustProps } from './adjust-contributions.tsx';
import { Amount, blueGhostClass, Contributions } from './contributions.tsx';
import type { viewOf } from './goal-view.ts';

export function GoalContributions({
  view,
  saveKey,
  onAdjust,
  ...props
}: Omit<AdjustProps, 'saveKey'> & {
  /** The goal as saved. */
  view: ReturnType<typeof viewOf>;
  /** There while the goal is in Adjust. */
  saveKey: AdjustProps['saveKey'] | undefined;
  onAdjust: () => void;
}): ReactElement {
  const { goal, budget, currentMonth, others } = props;

  if (saveKey !== undefined) {
    return <AdjustContributions {...props} saveKey={saveKey} />;
  }
  return (
    <Contributions
      goalName={goal.name}
      view={view}
      others={others}
      budget={budget}
      currentMonth={currentMonth}
      action={
        // A reached goal asks for nothing, so there is nothing to adjust.
        view.forecast.status !== 'reached' && (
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
