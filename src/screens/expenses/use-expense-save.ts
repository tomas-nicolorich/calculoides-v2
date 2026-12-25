// The saves of an Expense: recording or changing it, and deleting it.
import {
  submitExpense,
  submitExpenseDeletion,
  submitNewExpense,
} from '../../server/expenses.functions.ts';
import { monthRefusal } from '../month/month-refusal.ts';
import { recordRefusal, type Named } from '../records/record-refusal.ts';
import { useSave } from '../use-save.ts';
import type { expenseFieldsOf } from './expense-draft.ts';

type Result = Awaited<ReturnType<typeof submitExpense>>;

/** Which Expense of which Group. */
interface Which {
  groupId: string;
  expenseId: string;
}

type Sent = NonNullable<ReturnType<typeof expenseFieldsOf>> & Which;

function explainFor(group: Named | null | undefined) {
  return (result: Result): string | null => {
    switch (result.outcome) {
      case 'done': {
        return null;
      }
      case 'not-counted': {
        return "That month doesn't count the Member who paid.";
      }
      case 'no-category': {
        return "That month doesn't have this category. Choose another one.";
      }
      case 'deleted': {
        return "This Expense was deleted, so this wasn't saved.";
      }
      case 'refused': {
        return result.role === null
          ? monthRefusal(result)
          : "Only the Owner can change an Expense someone else paid, so this wasn't saved.";
      }
      case 'archived':
      case 'missing':
      case 'future': {
        break;
      }
    }
    return recordRefusal(result, group);
  };
}

export function useExpenseSave(
  isNew: boolean,
  { group, onDone }: { group: Named | null | undefined; onDone: () => void },
) {
  return useSave(
    (data: Sent): Promise<Result> => (isNew ? submitNewExpense({ data }) : submitExpense({ data })),
    { onDone, explain: explainFor(group) },
  );
}

export function useExpenseDeletion({
  group,
  onDone,
}: {
  group: Named | null | undefined;
  onDone: () => void;
}) {
  return useSave((data: Which) => submitExpenseDeletion({ data }), {
    onDone,
    explain: explainFor(group),
  });
}
