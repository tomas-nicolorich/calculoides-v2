// What "Delete All" asks before it empties a month of its Expenses or Transfers.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { monthAndYear } from '../../calendar/months.ts';
import {
  submitDeleteAllExpenses,
  submitDeleteAllTransfers,
} from '../../server/records.functions.ts';
import { monthRefusal } from '../month/month-refusal.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { Field } from '../ui/form.tsx';
import { Input } from '../ui/input.tsx';
import { useSave } from '../use-save.ts';

const kinds = {
  expenses: { one: 'Expense', many: 'Expenses', send: submitDeleteAllExpenses },
  transfers: { one: 'Transfer', many: 'Transfers', send: submitDeleteAllTransfers },
};

export type Kind = keyof typeof kinds;

export function DeleteAllDialog({
  open,
  groupId,
  month,
  records,
  count,
  onClose,
}: {
  open: boolean;
  groupId: string;
  month: string;
  records: Kind;
  /** How many the month has, whatever is filtered. */
  count: number;
  onClose: () => void;
}): ReactElement {
  const { one, many, send } = kinds[records];
  const [typed, setTyped] = useState('');
  // Kept, so that the closing dialog doesn't count the month it emptied.
  const [sent, setSent] = useState<number | null>(null);
  const deletion = useSave((data: { groupId: string; month: string }) => send({ data }), {
    onDone: onClose,
    explain: (result) => (result.outcome === 'done' ? null : monthRefusal(result)),
  });
  const shown = deletion.failure === null ? (sent ?? count) : count;
  const which = shown === 1 ? `1 ${one}` : `all ${shown} ${many}`;

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={`Delete All ${many}`}
      description={`This deletes ${which} of ${monthAndYear(month)}, whatever the filters show. It can't be undone.`}
      pending={deletion.pending}
      onSubmit={() => {
        setSent(count);
        deletion.save({ groupId, month });
      }}
      failure={deletion.failure}
      submit={{
        label: `Delete All ${many}`,
        pendingLabel: 'Deleting…',
        variant: 'expense',
        disabled: deletion.blocked || typed.trim() !== 'DELETE',
      }}
    >
      <Field
        id="delete-all"
        label={
          <>
            Type <strong className="font-mono">DELETE</strong> to confirm
          </>
        }
      >
        <Input
          id="delete-all"
          placeholder="DELETE"
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
          }}
          autoComplete="off"
          // A phone's keyboard starts in capitals and corrects nothing.
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          readOnly={deletion.pending}
        />
      </Field>
    </FormDialog>
  );
}
