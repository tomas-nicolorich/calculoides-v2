// Adjust: a goal's Contributions as fields, with the total and the Projected Date
// that they would give. A Member changes their own, and the Owner anyone's.
// Unmounting it, as Cancel does, drops what wasn't saved.
import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { membersOverCeiling } from '../../calculations/savings.ts';
import { submitContributions } from '../../server/savings.functions.ts';
import type { Budget, Member } from '../month/queries.ts';
import { RowAmountInput } from '../ui/amount-field.tsx';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { cn } from '../ui/cn.ts';
import { useSave } from '../use-save.ts';
import {
  adjustedView,
  resetRows,
  typeIn,
  undoReset,
  untouched,
  type ContributionChange,
} from './adjustment.ts';
import { Amount, blueGhostClass, Contributions } from './contributions.tsx';
import { explainContributionsSave } from './explain-goal-save.ts';
import { lookOf } from './goal-view.ts';
import { contributionsSaveKey, type Goal } from './queries.ts';

const answerClass = 'flex-1 font-bold uppercase tracking-widest text-xs';

export interface AdjustProps {
  groupId: string;
  goal: Goal;
  /** The Current Period. */
  budget: Budget;
  currentMonth: string;
  /** The Contributions to each other goal, as saved. */
  others: ReadonlyMap<string, number>[];
  /** After Cancel or a save. */
  onClose: () => void;
  /** The save found the goal deleted. */
  onGone: (name: string) => void;
}

function useContributionsSave({ groupId, goal, onClose, onGone }: AdjustProps) {
  return useSave(
    async (contributions: ContributionChange[]) => {
      const sent = { groupId, goalId: goal.id, contributions };
      const result = await submitContributions({ data: sent });
      // Said before the reload, which takes this card away.
      if (result.outcome === 'deleted') {
        onGone(goal.name);
      }
      return result;
    },
    { onDone: onClose, explain: explainContributionsSave, key: contributionsSaveKey(goal.id) },
  );
}

export function AdjustContributions(props: AdjustProps): ReactElement {
  const { goal, budget, currentMonth, others, onClose } = props;
  const [adjustment, setAdjustment] = useState(untouched);
  const { save, pending, blocked, failure } = useContributionsSave(props);
  const view = adjustedView(goal, budget.members, currentMonth, adjustment);
  const { rows, total, forecast, contributions, changed, wrong } = view;
  const look = lookOf(forecast);
  const mayChange = (member: Member): boolean => budget.role === 'owner' || member.isSelf;

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (wrong !== null) {
      return;
    }
    if (changed.length === 0) {
      onClose();
      return;
    }
    save(changed);
  }

  const message = wrong ?? failure;

  return (
    // The messages here say what is wrong, instead of the browser's bubbles.
    <form noValidate onSubmit={submit}>
      <Contributions
        goalName={goal.name}
        rows={rows}
        total={total}
        over={membersOverCeiling([...others, contributions], budget)}
        currentMonth={currentMonth}
        renderAmount={(row) =>
          // A row that was typed in stays a field, so that it can still be copied.
          mayChange(row.member) || view.typed.has(row.member.id) ? (
            <span className="w-24 flex-none">
              <RowAmountInput
                label={`Contribution for ${row.member.name}`}
                value={row.text}
                isWrong={row.isWrong}
                readOnly={pending}
                onType={(text) => {
                  const typed = { memberId: row.member.id, text };
                  setAdjustment((before) => typeIn(before, typed, view.amounts));
                }}
                className="border-brand-balance/30 text-right"
              />
            </span>
          ) : (
            <Amount {...row} />
          )
        }
      >
        <div className="space-y-2 transition-all duration-200 ease-out starting:opacity-0 starting:-translate-y-1">
          <Button
            variant="ghost"
            size="sm"
            className={cn('w-full', blueGhostClass)}
            disabled={pending}
            onClick={() => {
              const mine = rows.filter((row) => mayChange(row.member));
              const ids = mine.map((row) => row.member.id);
              setAdjustment((before) => resetRows(before, ids, view.amounts));
            }}
          >
            Reset to Income Split
          </Button>
          {adjustment.beforeReset !== null && (
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              disabled={pending}
              onClick={() => {
                setAdjustment(undoReset);
              }}
            >
              Undo Reset
            </Button>
          )}
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Editing a Member’s Contribution recalculates the Projected Date.
          </p>
          <p
            aria-live="polite"
            className="text-[11px] font-semibold text-slate-500 dark:text-slate-400"
          >
            Projected Date:{' '}
            <span className={cn('font-mono tabular-nums', look.projectedColour)}>
              {look.projected}
            </span>
          </p>
          {message !== null && <Alert>{message}</Alert>}
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className={answerClass} disabled={pending} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              className={answerClass}
              disabled={pending || blocked || wrong !== null}
            >
              {pending ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </Contributions>
    </form>
  );
}
