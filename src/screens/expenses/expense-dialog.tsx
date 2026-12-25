// The dialog that records an Expense or changes one, and asks before deleting it.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { formatMoney } from '../../money/money.ts';
import { Button } from '../ui/button.tsx';
import { FormDialog } from '../ui/form-dialog.tsx';
import { LoadError } from '../ui/load-error.tsx';
import { ExpenseFields } from './expense-fields.tsx';
import type { ListedExpense } from './queries.ts';
import { useExpenseDraft } from './use-expense-draft.ts';
import { useExpenseDeletion, useExpenseSave } from './use-expense-save.ts';

/** One opening of the dialog. */
export interface OpenedExpense {
  open: boolean;
  /** Counts the openings, so that each one starts afresh. */
  opening: number;
  /** Chosen when it opens for a new one, so that trying again can't record it twice. */
  expenseId: string;
  /** As it was when the dialog opened, or `null` for a new one. */
  expense: ListedExpense | null;
  /** Where the date of a new one starts. */
  date: string;
  /** It opens by asking whether to delete. */
  deleting: boolean;
}

interface ExpenseDialogProps {
  groupId: string;
  opened: OpenedExpense;
  /** What "Add Expense" says about itself, which each screen words its own way. */
  addDescription: string;
  onClose: () => void;
}

/** Give it a new `key` for each opening, so that it starts afresh. */
export function ExpenseDialog({
  groupId,
  opened,
  addDescription,
  onClose,
}: ExpenseDialogProps): ReactElement {
  const { open, expenseId, expense } = opened;
  const isNew = expense === null;
  const form = useExpenseDraft(groupId, opened);
  const [confirming, setConfirming] = useState(opened.deleting);
  const saving = useExpenseSave(isNew, { group: form.group, onDone: onClose });
  const deletion = useExpenseDeletion({ group: form.group, onDone: onClose });
  const { fields } = form;

  if (confirming && expense !== null) {
    return (
      <FormDialog
        open={open}
        onClose={onClose}
        // Back to the form it came from, or closed if it came from the list.
        onCancel={
          opened.deleting
            ? undefined
            : () => {
                setConfirming(false);
              }
        }
        title="Delete Expense"
        description={`Delete "${expense.description}" (${formatMoney(expense.amountCents)})? This action cannot be undone.`}
        pending={deletion.pending}
        onSubmit={() => {
          deletion.save({ groupId, expenseId });
        }}
        failure={deletion.failure}
        submit={{
          label: 'Delete Expense',
          pendingLabel: 'Deleting…',
          variant: 'expense',
          disabled: deletion.blocked,
        }}
      />
    );
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={isNew ? 'Add Expense' : 'Edit Expense'}
      description={isNew ? addDescription : 'Update the details of this Expense.'}
      pending={saving.pending}
      onSubmit={() => {
        if (fields !== null) {
          saving.save({ groupId, expenseId, ...fields });
        }
      }}
      failure={saving.failure}
      submit={{
        label: isNew ? 'Log Expense' : 'Save Changes',
        disabled: saving.blocked || fields === null,
      }}
      extra={
        isNew ? undefined : (
          <Button
            variant="ghost"
            className="text-brand-expense hover:text-brand-expense dark:text-brand-expense"
            disabled={saving.pending}
            onClick={() => {
              setConfirming(true);
            }}
          >
            Delete
          </Button>
        )
      }
    >
      {form.budget.isError && (
        <LoadError
          message="Couldn't load the categories of this month."
          stale={form.budget.data !== undefined}
          onRetry={() => void form.budget.refetch()}
        />
      )}
      <ExpenseFields
        draft={form.draft}
        choices={form.choices}
        isLoading={form.budget.data === undefined && !form.budget.isError}
        dates={form.dates}
        dateProblem={form.dateProblem}
        pending={saving.pending}
        onChange={form.change}
      />
    </FormDialog>
  );
}
