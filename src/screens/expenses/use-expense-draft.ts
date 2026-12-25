// What the Expense dialog holds while it is open: the draft, what its month
// offers, and why its date can't be saved.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { monthAndYear, monthOf } from '../../calendar/months.ts';
import { groupQuery } from '../groups/queries.ts';
import { monthBudgetQuery } from '../month/queries.ts';
import { dateLimits } from '../records/record-date.ts';
import { choicesFor, expenseDraftOf, expenseFieldsOf, type ExpenseDraft } from './expense-draft.ts';
import type { ListedExpense } from './queries.ts';

export function useExpenseDraft(
  groupId: string,
  { expense, date }: { expense: ListedExpense | null; date: string },
) {
  const { data: group } = useQuery(groupQuery(groupId));
  const [draft, setDraft] = useState(() => expenseDraftOf(expense, date));
  const month = monthOf(draft.date);
  const budget = useQuery(monthBudgetQuery(groupId, month));
  const archived = group?.months.some((kept) => kept.month === month && kept.isArchived) === true;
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
    fields: archived ? null : expenseFieldsOf(draft, choices),
    /** The first and the last day it can have. */
    dates: dateLimits(group?.months),
    dateProblem: archived
      ? `${monthAndYear(month)} is archived, so nothing in it can change.`
      : null,
  };
}
