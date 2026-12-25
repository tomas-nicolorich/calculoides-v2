// The month's Budget Categories, and the dialog that adds and changes them.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { monthBudgetQuery } from '../month/queries.ts';
import { DataCard } from '../ui/data-card.tsx';
import { CategoryDialog } from './category-dialog.tsx';
import type { Category } from './category-draft.ts';
import { CategoriesSkeleton, CategoryList } from './category-list.tsx';

interface OpenedDialog {
  open: boolean;
  /** Counts the openings, so that each one starts afresh. */
  opening: number;
  categoryId: string;
  /** As it was when the dialog opened, or `null` for a new one. */
  category: Category | null;
}

export function BudgetCategories({
  groupId,
  month,
  isCurrent,
}: {
  groupId: string;
  month: string;
  isCurrent: boolean;
}): ReactElement {
  const query = useQuery(monthBudgetQuery(groupId, month));
  // Kept after closing, so that the closing dialog keeps what it shows.
  const [dialog, setDialog] = useState<OpenedDialog | null>(null);
  const budget = query.data;

  function openDialog(category: Category | null): void {
    setDialog((before) => ({
      open: true,
      opening: (before?.opening ?? 0) + 1,
      categoryId: category?.id ?? crypto.randomUUID(),
      category,
    }));
  }

  return (
    <>
      <DataCard
        title="Budget Categories"
        query={query}
        message="Couldn't load the Budget Categories."
        skeleton={<CategoriesSkeleton />}
      >
        {(data) => <CategoryList budget={data} isCurrent={isCurrent} onOpen={openDialog} />}
      </DataCard>
      {dialog !== null && budget !== undefined && budget !== null && (
        <CategoryDialog
          key={dialog.opening}
          open={dialog.open}
          groupId={groupId}
          categoryId={dialog.categoryId}
          // The newest copy of it, or the one it opened with if it is gone.
          category={
            dialog.category === null
              ? null
              : (budget.categories.find((kept) => kept.id === dialog.categoryId) ?? dialog.category)
          }
          members={budget.members}
          onClose={() => {
            setDialog((before) => before && { ...before, open: false });
          }}
        />
      )}
    </>
  );
}
