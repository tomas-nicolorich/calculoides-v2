// One category in the list: its header, and when it is open each Member's part
// and what can be done with the category.
import { useId, useState } from 'react';
import type { ReactElement } from 'react';
import type { Budget, Category, Member } from '../month/queries.ts';
import { CategoryActions } from './category-actions.tsx';
import type { CategoryDeletion } from './category-draft.ts';
import { CategoryHeader } from './category-header.tsx';
import { CategoryQuotas } from './category-quotas.tsx';

export function CategoryRow({
  groupId,
  category,
  budget,
  isCurrent,
  onEdit,
  onCorrect,
  onTransfer,
  deletion,
}: {
  groupId: string;
  category: Category;
  /** The month the category is in. */
  budget: Budget;
  isCurrent: boolean;
  onEdit: () => void;
  onCorrect: (() => void) | null;
  /** Records a Transfer from a Member, or `null` in a month that takes none. */
  onTransfer: ((giver: Member) => void) | null;
  /** `null` where nothing can be deleted or kept. */
  deletion: CategoryDeletion | null;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const detailsId = useId();

  return (
    <li className="overflow-hidden rounded-2xl border border-slate-100 dark:border-slate-800">
      <CategoryHeader
        category={category}
        budget={budget}
        isCurrent={isCurrent}
        open={open}
        detailsId={detailsId}
        onToggle={() => {
          setOpen((before) => !before);
        }}
      />
      {open && (
        <div id={detailsId} className="space-y-3 px-4 pb-4">
          <CategoryQuotas category={category} budget={budget} onTransfer={onTransfer} />
          <CategoryActions
            groupId={groupId}
            category={category}
            isCurrent={isCurrent}
            onEdit={onEdit}
            onCorrect={onCorrect}
            deletion={deletion}
          />
        </div>
      )}
    </li>
  );
}
