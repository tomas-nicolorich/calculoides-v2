// Opening the Expense dialog, for every screen that has it.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { startingDate } from '../records/record-date.ts';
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
  // Kept after closing, so that the closing dialog keeps what it shows.
  const [opened, setOpened] = useState<OpenedExpense | null>(null);

  function open(expense: ListedExpense | null, deleting: boolean): void {
    setOpened((before) => ({
      open: true,
      opening: (before?.opening ?? 0) + 1,
      expenseId: expense?.id ?? crypto.randomUUID(),
      expense,
      date: startingDate(month),
      deleting,
    }));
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
      opened === null ? null : (
        <ExpenseDialog
          key={opened.opening}
          groupId={groupId}
          opened={opened}
          addDescription={addDescription}
          onClose={() => {
            setOpened((before) => before && { ...before, open: false });
          }}
        />
      ),
  };
}
