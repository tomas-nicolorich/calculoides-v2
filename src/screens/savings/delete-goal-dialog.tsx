// Asks the Owner before a Savings Goal is deleted.
import type { ReactElement } from 'react';
import { submitGoalDeletion } from '../../server/savings.functions.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { useSave } from '../use-save.ts';
import { explainGoalSave } from './explain-goal-save.ts';
import type { Goal } from './queries.ts';

/** Give it a new `key` for each opening, so that it starts afresh. */
export function DeleteGoalDialog({
  open,
  groupId,
  goal: { id: goalId, name },
  onClose,
  onDeleted,
}: {
  open: boolean;
  groupId: string;
  goal: Goal;
  onClose: () => void;
  /** Before the dialog closes after a delete. */
  onDeleted: (goalId: string) => void;
}): ReactElement {
  const { save, pending, blocked, failure } = useSave(
    (sent: { groupId: string; goalId: string }) => submitGoalDeletion({ data: sent }),
    {
      onDone: () => {
        onDeleted(goalId);
        onClose();
      },
      explain: explainGoalSave,
    },
  );

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Delete Savings Goal"
      pending={pending}
      onSubmit={() => {
        save({ groupId, goalId });
      }}
      failure={failure}
      submit={{
        label: 'Delete Savings Goal',
        pendingLabel: 'Deleting…',
        variant: 'expense',
        disabled: blocked,
      }}
    >
      <p className="text-sm text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">
        {`This permanently deletes "${name}" and its Contributions.`}
      </p>
    </FormDialog>
  );
}
