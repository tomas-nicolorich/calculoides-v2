// Opening the Expense dialog, for every screen that has it.
import type { ReactElement } from 'react';
import { startingDate } from '../records/record-date.ts';
import { useOpening } from '../use-opening.ts';
import { ExpenseDialog, type OpenedExpense } from './expense-dialog.tsx';
import type { ListedExpense } from './queries.ts';

export function useExpenseDialog({
  groupId,
  month,
  addDescription,
}: {
  groupId: string;
  /** The month on screen, which the date of a new Expense follows. */
  month: string;
  addDescription: string;
}): {
  add: () => void;
  edit: (expense: ListedExpense) => void;
  remove: (expense: ListedExpense) => void;
  /** Goes anywhere in the screen. */
  dialog: ReactElement | null;
} {
  const dialog = useOpening<OpenedExpense>();

  function open(expense: ListedExpense | null, deleting: boolean): void {
    dialog.show({
      expenseId: expense?.id ?? crypto.randomUUID(),
      expense,
      date: startingDate(month),
      deleting,
    });
  }

  return {
    add: () => {
      open(null, false);
    },
    edit: (expense) => {
      open(expense, false);
    },
    remove: (expense) => {
      open(expense, true);
    },
    dialog:
      dialog.shown === null ? null : (
        <ExpenseDialog
          key={dialog.opening}
          open={dialog.open}
          groupId={groupId}
          opened={dialog.shown}
          addDescription={addDescription}
          onClose={dialog.close}
        />
      ),
  };
}
