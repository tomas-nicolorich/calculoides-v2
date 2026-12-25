// What the Expense dialog holds while it is open: the draft, what its month
// offers, and why its date can't be saved.
import { useState } from 'react';
import { useRecordMonth } from '../records/use-record-month.ts';
import { choicesFor, expenseDraftOf, expenseFieldsOf, type ExpenseDraft } from './expense-draft.ts';
import type { ListedExpense } from './queries.ts';

export function useExpenseDraft(
  groupId: string,
  { expense, date }: { expense: ListedExpense | null; date: string },
) {
  const [draft, setDraft] = useState(() => expenseDraftOf(expense, date));
  const { group, month, budget, isArchived, dates, dateProblem } = useRecordMonth(
    groupId,
    draft.date,
  );
  const choices = choicesFor(draft, budget.data, month);
  return {
    group,
    draft,
    change: (changed: Partial<ExpenseDraft>) => {
      setDraft((before) => ({ ...before, ...changed }));
    },
    budget,
    choices,
    /** What to send, or `null` while the form can't be saved. */
    fields: isArchived ? null : expenseFieldsOf(draft, choices),
    dates,
    dateProblem,
  };
}
