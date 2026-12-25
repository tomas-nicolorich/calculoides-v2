// Asks the Owner before an Archive is undone.
import type { ReactElement } from 'react';
import { monthAndYear, monthName } from '../../calendar/months.ts';
import { submitUndoArchive } from '../../server/archives.functions.ts';
import { monthRefusal } from '../month/month-refusal.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { useSave } from '../use-save.ts';

type Answer = Awaited<ReturnType<typeof submitUndoArchive>>;

function explain(result: Answer): string | null {
  if (result.outcome === 'done') {
    return null;
  }
  if (result.outcome === 'not-archived') {
    return `${monthName(result.month)} is open again already.`;
  }
  return monthRefusal(result);
}

/** Give it a new `key` for each opening, so that it starts afresh. */
export function UndoArchiveDialog({
  open,
  groupId,
  month,
  onClose,
  onUndone,
}: {
  open: boolean;
  groupId: string;
  month: string;
  onClose: () => void;
  onUndone: () => void;
}): ReactElement {
  const { save, pending, blocked, failure } = useSave(
    (sent: { groupId: string; month: string }) => submitUndoArchive({ data: sent }),
    { onDone: onUndone, explain },
  );

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={`Undo the Archive of ${monthAndYear(month)}?`}
      description="The month opens again with the same Expenses and Transfers, and its Settlements are deleted. Archiving it again calculates new ones. Monthly Reports someone already printed may no longer match."
      pending={pending}
      onSubmit={() => {
        save({ groupId, month });
      }}
      failure={failure}
      submit={{ label: 'Undo Archive', pendingLabel: 'Undoing…', disabled: blocked }}
    />
  );
}
