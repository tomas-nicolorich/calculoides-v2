// One category in the list: its header, and when it is open each Member's part
// and what can be done with the category.
import { useId, useState } from 'react';
import type { ReactElement } from 'react';
import type { Budget, Category, Member } from '../month/queries.ts';
import { cn } from '../ui/cn.ts';
import { CategoryActions } from './category-actions.tsx';
import type { CategoryDeletion } from './category-draft.ts';
import { CategoryHeader } from './category-header.tsx';
import { CategoryQuotas } from './category-quotas.tsx';

/**
 * The list on phones runs from edge to edge of its card (`p-6`), with a line
 * between the rows, like the Expenses. From `md` up each row is a box.
 */
export const categoryListClass =
  'flex flex-col border-slate-100 max-md:-mx-6 max-md:border-t md:gap-2 dark:border-slate-800';

export const categoryRowClass =
  'border-slate-100 max-md:border-b max-md:last:border-b-0 md:rounded-2xl md:border dark:border-slate-800';

/** What can be done with one category from where it is listed. */
export interface RowChanges {
  onEdit: () => void;
  onCorrect: (() => void) | null;
  /** Records a Transfer from a Member, or `null` in a month that takes none. */
  onTransfer: ((giver: Member) => void) | null;
  /** `null` where nothing can be deleted or kept. */
  deletion: CategoryDeletion | null;
}

export function CategoryRow({
  groupId,
  category,
  budget,
  isCurrent,
  changes,
}: {
  groupId: string;
  category: Category;
  /** The month the category is in. */
  budget: Budget;
  isCurrent: boolean;
  /** `null` on a History page, which only shows the month. */
  changes: RowChanges | null;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const detailsId = useId();

  return (
    <li className={cn(categoryRowClass, 'overflow-hidden')}>
      <CategoryHeader
        category={category}
        budget={budget}
        isCurrent={isCurrent}
        showsSpent={changes === null}
        open={open}
        detailsId={detailsId}
        onToggle={() => {
          setOpen((before) => !before);
        }}
      />
      {open && (
        <div id={detailsId} className="space-y-3 px-6 pb-4 md:px-4">
          <CategoryQuotas
            category={category}
            budget={budget}
            onTransfer={changes?.onTransfer ?? null}
          />
          {changes !== null && (
            <CategoryActions
              groupId={groupId}
              category={category}
              isCurrent={isCurrent}
              onEdit={changes.onEdit}
              onCorrect={changes.onCorrect}
              deletion={changes.deletion}
            />
          )}
        </div>
      )}
    </li>
  );
}
