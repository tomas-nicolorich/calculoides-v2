// The month's Budget Categories, the dialog that adds and changes them, and the
// Owner's correction of an amount in a past Open Period.
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { monthBudgetQuery, type Budget, type Category, type MonthState } from '../month/queries.ts';
import { useTransferDialog } from '../transfers/transfer-dialog.tsx';
import { DataCard } from '../ui/data-card.tsx';
import { useOpening } from '../use-opening.ts';
import { CategoryDialog } from './category-dialog.tsx';
import type { CategoryDeletion } from './category-draft.ts';
import { CategoriesSkeleton, CategoryList } from './category-list.tsx';
import { CorrectAmountDialog } from './correct-amount-dialog.tsx';

/** What the form of a category opens with. */
interface Editing {
  /** The month on screen when the dialog opened, which the change starts with. */
  month: string;
  categoryId: string;
  /** As it was when the dialog opened, or `null` for a new one. */
  category: Category | null;
}

/** The newest copy of the category, or the one a dialog opened with if it is gone. */
function newest(budget: Budget, opened: Category): Category {
  return budget.categories.find((kept) => kept.id === opened.id) ?? opened;
}

/**
 * The form, with the figures of the month it opened in, which the screen behind
 * leaves when that month ends.
 */
function OpenedCategoryDialog({
  groupId,
  open,
  editing: { month, categoryId, category },
  onClose,
}: {
  groupId: string;
  open: boolean;
  editing: Editing;
  onClose: () => void;
}): ReactElement | null {
  const { data: budget } = useQuery(monthBudgetQuery(groupId, month));
  if (budget === undefined || budget === null) {
    return null;
  }
  return (
    <CategoryDialog
      open={open}
      groupId={groupId}
      month={month}
      categoryId={categoryId}
      category={category === null ? null : newest(budget, category)}
      members={budget.members}
      onClose={onClose}
    />
  );
}

export function BudgetCategories({
  groupId,
  month,
  state,
  deletion,
}: {
  groupId: string;
  month: string;
  state: MonthState;
  deletion: CategoryDeletion;
}): ReactElement {
  const isCurrent = state === 'current';
  const isPastOpen = state === 'past-open';
  const query = useQuery(monthBudgetQuery(groupId, month));
  const editor = useOpening<Editing>();
  const correction = useOpening<Category>();
  const transfer = useTransferDialog(groupId, month);
  const budget = query.data;

  function openDialog(category: Category | null): void {
    editor.show({ month, categoryId: category?.id ?? crypto.randomUUID(), category });
  }

  return (
    <>
      <DataCard
        title="Budget Categories"
        query={query}
        message="Couldn't load the Budget Categories."
        skeleton={<CategoriesSkeleton />}
      >
        {(data) => (
          <CategoryList
            groupId={groupId}
            budget={data}
            isCurrent={isCurrent}
            changes={{
              onOpen: openDialog,
              onCorrect: isPastOpen && data.role === 'owner' ? correction.show : null,
              // Both kinds of Open Period take Transfers.
              onTransfer: isCurrent || isPastOpen ? transfer.record : null,
              deletion: isCurrent && data.role === 'owner' ? deletion : null,
            }}
          />
        )}
      </DataCard>
      {editor.shown !== null && (
        <OpenedCategoryDialog
          key={editor.opening}
          open={editor.open}
          groupId={groupId}
          editing={editor.shown}
          onClose={editor.close}
        />
      )}
      {correction.shown !== null && budget !== undefined && budget !== null && (
        <CorrectAmountDialog
          key={correction.opening}
          open={correction.open}
          groupId={groupId}
          month={month}
          category={newest(budget, correction.shown)}
          onClose={correction.close}
        />
      )}
      {transfer.dialog}
    </>
  );
}
