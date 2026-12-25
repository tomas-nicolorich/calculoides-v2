// The form for a new Savings Goal, and for changing one.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { monthAfter } from '../../calendar/months.ts';
import { submitGoal, submitNewGoal } from '../../server/savings.functions.ts';
import { AmountField } from '../ui/amount-field.tsx';
import { FormDialog } from '../ui/form-dialog.tsx';
import { Field } from '../ui/form.tsx';
import { IconPicker } from '../ui/icon-picker.tsx';
import { Input } from '../ui/input.tsx';
import { MonthField } from '../ui/month-field.tsx';
import { useSave } from '../use-save.ts';
import { explainGoalSave } from './explain-goal-save.ts';
import { draftOf, fieldsOf, newDraft, type Draft } from './goal-draft.ts';
import type { Goal } from './queries.ts';

interface GoalDialogProps {
  open: boolean;
  groupId: string;
  /** Chosen when the dialog opens, so that trying again can't create a second goal. */
  goalId: string;
  /** The goal as it was when the dialog opened, or `null` for a new one. */
  goal: Goal | null;
  currentMonth: string;
  onClose: () => void;
}

type Sent = Parameters<typeof submitNewGoal>[0]['data'];

/**
 * A change sends the Target Date only when the form changed it, so that it can't
 * move back one that someone else moved while the dialog was open.
 */
function send(sent: Sent, goal: Goal | null): ReturnType<typeof submitGoal> {
  if (goal === null) {
    return submitNewGoal({ data: sent });
  }
  const targetMonth = sent.targetMonth === goal.targetMonth ? null : sent.targetMonth;
  return submitGoal({ data: { ...sent, targetMonth } });
}

function GoalFields({
  draft,
  currentMonth,
  pending,
  onChange,
}: {
  draft: Draft;
  currentMonth: string;
  pending: boolean;
  onChange: (changed: Partial<Draft>) => void;
}): ReactElement {
  return (
    <>
      <Field id="goal-name" label="Name">
        <Input
          id="goal-name"
          value={draft.name}
          onChange={(event) => {
            onChange({ name: event.target.value });
          }}
          placeholder="e.g. New Sofa, Vacation"
          required
          autoFocus
          autoComplete="off"
          readOnly={pending}
        />
      </Field>
      <IconPicker
        icon={draft.icon}
        onChange={(icon) => {
          onChange({ icon });
        }}
        disabled={pending}
      />
      <div className="grid grid-cols-2 items-start gap-4">
        <AmountField
          id="goal-target"
          label="Target (€)"
          isAboveZero
          value={draft.target}
          pending={pending}
          onChange={(target) => {
            onChange({ target });
          }}
        />
        <AmountField
          id="goal-current"
          label="Current Amount (€)"
          isOptional
          value={draft.current}
          pending={pending}
          onChange={(current) => {
            onChange({ current });
          }}
        />
      </div>
      <MonthField
        id="goal-month"
        label="Target Date"
        value={draft.targetMonth}
        min={monthAfter(currentMonth, 1)}
        disabled={pending}
        onChange={(targetMonth) => {
          onChange({ targetMonth });
        }}
      >
        {draft.targetMonth === '' && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Required to save this Savings Goal
          </p>
        )}
      </MonthField>
    </>
  );
}

/** Give it a new `key` for each opening, so that it starts afresh. */
export function GoalDialog({
  open,
  groupId,
  goalId,
  goal,
  currentMonth,
  onClose,
}: GoalDialogProps): ReactElement {
  const isNew = goal === null;
  const [draft, setDraft] = useState(() => (goal === null ? newDraft() : draftOf(goal)));
  const { save, pending, blocked, failure } = useSave((sent: Sent) => send(sent, goal), {
    onDone: onClose,
    explain: explainGoalSave,
  });
  const fields = fieldsOf(draft);

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={isNew ? 'New Savings Goal' : 'Edit Savings Goal'}
      description={
        isNew
          ? 'The monthly Contributions are split by each Member’s income.'
          : 'Change its name, icon, target, Current Amount or Target Date.'
      }
      pending={pending}
      onSubmit={() => {
        if (fields !== null) {
          save({ groupId, goalId, ...fields });
        }
      }}
      failure={failure}
      submit={{
        label: isNew ? 'Save Savings Goal' : 'Save Changes',
        disabled: blocked || fields === null,
      }}
    >
      <GoalFields
        draft={draft}
        currentMonth={currentMonth}
        pending={pending}
        onChange={(changed) => {
          setDraft((before) => ({ ...before, ...changed }));
        }}
      />
    </FormDialog>
  );
}
