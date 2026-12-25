// "Delete All" of the Expenses or the Transfers of the month on screen, which only
// the Owner is offered.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Trash2 } from 'lucide-react';
import { monthAndYear } from '../../calendar/months.ts';
import {
  submitDeleteAllExpenses,
  submitDeleteAllTransfers,
} from '../../server/records.functions.ts';
import { monthRefusal } from '../month/month-refusal.ts';
import { Button } from '../ui/button.tsx';
import { FormDialog } from '../ui/form-dialog.tsx';
import { Field } from '../ui/form.tsx';
import { Input } from '../ui/input.tsx';
import { useSave } from '../use-save.ts';

const kinds = {
  expenses: { one: 'Expense', many: 'Expenses', send: submitDeleteAllExpenses },
  transfers: { one: 'Transfer', many: 'Transfers', send: submitDeleteAllTransfers },
};

type Kind = keyof typeof kinds;

interface Asked {
  groupId: string;
  month: string;
  records: Kind;
  /** How many the month has, whatever is filtered. */
  count: number;
}

function Dialog({
  open,
  groupId,
  month,
  records,
  count,
  onClose,
}: Asked & { open: boolean; onClose: () => void }): ReactElement {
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

export function DeleteAll({
  groupId,
  view: { month, isArchived, records: filtered },
  records,
  total,
}: {
  groupId: string;
  view: { month: string; isArchived: boolean; records: { isDated: boolean } };
  records: Kind;
  /** The month's unfiltered list, which counts it and says what the User is. */
  total: {
    data: { role: 'owner' | 'member'; count: number } | null | undefined;
    refetch: () => unknown;
  };
}): ReactElement {
  // Kept after closing, so that the closing dialog keeps what it shows.
  const [opened, setOpened] = useState<{ open: boolean; opening: number } | null>(null);
  const count = total.data?.count ?? 0;
  // While dates search across months, there is no month on screen to empty.
  const offered = total.data?.role === 'owner' && !isArchived && !filtered.isDated;

  return (
    <>
      {offered && (
        <Button
          variant="outline"
          leadingIcon={<Trash2 size={16} aria-hidden="true" />}
          disabled={count === 0}
          onClick={() => {
            // The count may be from a while ago.
            void total.refetch();
            setOpened((before) => ({ open: true, opening: (before?.opening ?? 0) + 1 }));
          }}
        >
          Delete All
        </Button>
      )}
      {/* Stays while a refusal takes the button away, to say why. */}
      {opened !== null && (
        <Dialog
          key={opened.opening}
          open={opened.open}
          groupId={groupId}
          month={month}
          records={records}
          count={count}
          onClose={() => {
            setOpened((before) => before && { ...before, open: false });
          }}
        />
      )}
    </>
  );
}
