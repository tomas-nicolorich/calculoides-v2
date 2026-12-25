// The month's Budget Categories, the dialog that adds and changes them, and the
// Owner's correction of an amount in a past Open Period.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useOpening } from '../members/use-opening.ts';
import { monthBudgetQuery } from '../month/queries.ts';
import { useTransferDialog } from '../transfers/transfer-dialog.tsx';
import { DataCard } from '../ui/data-card.tsx';
import { CategoryDialog } from './category-dialog.tsx';
import type { Budget, Category, CategoryDeletion } from './category-draft.ts';
import { CategoriesSkeleton, CategoryList } from './category-list.tsx';
import { CorrectAmountDialog } from './correct-amount-dialog.tsx';

interface OpenedDialog {
  open: boolean;
  /** Counts the openings, so that each one starts afresh. */
  opening: number;
  categoryId: string;
  /** As it was when the dialog opened, or `null` for a new one. */
  category: Category | null;
}

/** The newest copy of the category, or the one a dialog opened with if it is gone. */
function newest(budget: Budget, opened: Category): Category {
  return budget.categories.find((kept) => kept.id === opened.id) ?? opened;
}

export function BudgetCategories({
  groupId,
  month,
  isCurrent,
  isPastOpen,
  deletion,
}: {
  groupId: string;
  month: string;
  isCurrent: boolean;
  isPastOpen: boolean;
  deletion: CategoryDeletion;
}): ReactElement {
  const query = useQuery(monthBudgetQuery(groupId, month));
  // Kept after closing, so that the closing dialog keeps what it shows.
  const [dialog, setDialog] = useState<OpenedDialog | null>(null);
  const correction = useOpening();
  const [corrected, setCorrected] = useState<Category | null>(null);
  const transfer = useTransferDialog(groupId, month);
  const budget = query.data;

  function openDialog(category: Category | null): void {
    setDialog((before) => ({
      open: true,
      opening: (before?.opening ?? 0) + 1,
      categoryId: category?.id ?? crypto.randomUUID(),
      category,
    }));
  }

  function openCorrection(category: Category): void {
    setCorrected(category);
    correction.show();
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
            budget={data}
            isCurrent={isCurrent}
            onOpen={openDialog}
            onCorrect={isPastOpen && data.role === 'owner' ? openCorrection : null}
            // Both kinds of Open Period take Transfers.
            onTransfer={isCurrent || isPastOpen ? transfer.record : null}
            deletion={isCurrent && data.role === 'owner' ? deletion : null}
          />
        )}
      </DataCard>
      {dialog !== null && budget !== undefined && budget !== null && (
        <CategoryDialog
          key={dialog.opening}
          open={dialog.open}
          groupId={groupId}
          categoryId={dialog.categoryId}
          category={dialog.category === null ? null : newest(budget, dialog.category)}
          members={budget.members}
          onClose={() => {
            setDialog((before) => before && { ...before, open: false });
          }}
        />
      )}
      {corrected !== null && budget !== undefined && budget !== null && (
        <CorrectAmountDialog
          key={correction.opening}
          open={correction.open}
          groupId={groupId}
          month={month}
          category={newest(budget, corrected)}
          onClose={correction.close}
        />
      )}
      {transfer.dialog}
    </>
  );
}
