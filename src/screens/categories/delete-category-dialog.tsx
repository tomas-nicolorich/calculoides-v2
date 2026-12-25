// Asks the Owner before a category is deleted, and says which of the two cases
// applies: it leaves the month at once, or stays until the month ends.
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { monthName } from '../../calendar/months.ts';
import { submitCategoryDeletion } from '../../server/categories.functions.ts';
import { monthBudgetQuery } from '../month/queries.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { useSave } from '../use-save.ts';
import type { Category } from './category-draft.ts';
import { explainDeletion } from './explain-deletion.ts';

/** Whether the month, as last loaded, has an Expense or a Transfer in the category. */
function useHasRecords(groupId: string, month: string, categoryId: string): boolean {
  // Asked again as the dialog opens, so that its text fits what the month holds.
  const { data } = useQuery({ ...monthBudgetQuery(groupId, month), refetchOnMount: 'always' });
  const records = [...(data?.expenses ?? []), ...(data?.transfers ?? [])];
  return records.some((record) => record.categoryId === categoryId);
}

/** Give it a new `key` for each opening, so that it starts afresh. */
export function DeleteCategoryDialog({
  open,
  groupId,
  month,
  category,
  onClose,
}: {
  open: boolean;
  groupId: string;
  /** The current month, as it was on screen. */
  month: string;
  category: Category;
  onClose: () => void;
}): ReactElement {
  const { id: categoryId, name } = category;
  const hasRecords = useHasRecords(groupId, month, categoryId);
  const { save, pending, blocked, failure } = useSave(
    (sent: { groupId: string; month: string; categoryId: string }) =>
      submitCategoryDeletion({ data: sent }),
    { onDone: onClose, explain: (result) => explainDeletion(result, name, "wasn't deleted") },
  );

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Delete Category"
      pending={pending}
      onSubmit={() => {
        save({ groupId, month, categoryId });
      }}
      failure={failure}
      submit={{
        label: 'Delete Category',
        pendingLabel: 'Deleting…',
        variant: 'expense',
        disabled: blocked,
      }}
    >
      <p className="text-sm text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">
        {hasRecords
          ? `"${name}" has records this month, so it stays until ${monthName(month)} ends, and the next month won't have it. Until then you can press "Keep category".`
          : `"${name}" has no records this month, so it leaves ${monthName(month)} at once. Past months keep it.`}
      </p>
    </FormDialog>
  );
}
