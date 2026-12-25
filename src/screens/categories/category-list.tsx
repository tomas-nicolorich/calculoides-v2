// What the Budget Categories card holds once the month is loaded.
import type { ReactElement } from 'react';
import { Plus } from 'lucide-react';
import { byAmount } from '../../calculations/category.ts';
import { Button } from '../ui/button.tsx';
import { cn } from '../ui/cn.ts';
import type { Budget, Category, Member } from '../month/queries.ts';
import { Skeleton } from '../ui/skeleton.tsx';
import type { CategoryDeletion } from './category-draft.ts';
import {
  categoryListClass,
  CategoryRow,
  categoryRowClass,
  type RowChanges,
} from './category-row.tsx';

function NewCategory({ onClick }: { onClick: () => void }): ReactElement {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="flex-none"
      leadingIcon={<Plus size={16} aria-hidden="true" />}
      onClick={onClick}
    >
      New Category
    </Button>
  );
}

/** What can be done from the list. */
interface ListChanges {
  /** Opens the form: for a new category, or for `category`. */
  onOpen: (category: Category | null) => void;
  /** Opens the Owner's correction of the amount, or `null` where there is none. */
  onCorrect: ((category: Category) => void) | null;
  /** Records a Transfer in a category, or `null` in a month that takes none. */
  onTransfer: ((category: Category, giver: Member) => void) | null;
  /** Delete and "Keep category", or `null` where there are none. */
  deletion: CategoryDeletion | null;
}

function rowChanges(
  category: Category,
  { onOpen, onCorrect, onTransfer, deletion }: ListChanges,
): RowChanges {
  return {
    onEdit: () => {
      onOpen(category);
    },
    onCorrect:
      onCorrect &&
      (() => {
        onCorrect(category);
      }),
    onTransfer:
      onTransfer &&
      ((giver) => {
        onTransfer(category, giver);
      }),
    deletion,
  };
}

export function CategoryList({
  groupId,
  budget,
  isCurrent,
  changes,
}: {
  groupId: string;
  budget: Budget;
  /** Past months show no way to add or edit. */
  isCurrent: boolean;
  /** `null` on a History page, which only shows the month. */
  changes: ListChanges | null;
}): ReactElement {
  const add =
    isCurrent && changes !== null ? (
      <NewCategory
        onClick={() => {
          changes.onOpen(null);
        }}
      />
    ) : null;

  if (budget.categories.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-8">
        <p className="text-sm text-slate-400">No categories yet</p>
        {add}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-sm text-slate-400">
          Each Member&apos;s quota is set by income. Expand to see quotas.
        </p>
        {add}
      </div>
      <ul aria-label="Categories" className={categoryListClass}>
        {budget.categories.toSorted(byAmount).map((category) => (
          <CategoryRow
            key={category.id}
            groupId={groupId}
            category={category}
            budget={budget}
            isCurrent={isCurrent}
            changes={changes && rowChanges(category, changes)}
          />
        ))}
      </ul>
    </div>
  );
}

export function CategoriesSkeleton(): ReactElement {
  return (
    <div className="space-y-4" data-testid="categories-skeleton">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-56" />
        <Skeleton className="h-8 w-28 rounded-xl" />
      </div>
      <div className={categoryListClass}>
        {['first', 'second', 'third'].map((row) => (
          <div
            key={row}
            className={cn(categoryRowClass, 'flex items-center gap-3 px-6 py-4 md:px-4')}
          >
            <Skeleton className="h-10 w-10 flex-none rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
