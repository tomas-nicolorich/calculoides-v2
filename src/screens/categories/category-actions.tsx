// What can be done with an open category. A new action is a button here.
import type { ReactElement } from 'react';
import { Pencil } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import type { Category } from './category-draft.ts';

export function CategoryActions({
  category,
  isCurrent,
  onEdit,
}: {
  category: Category;
  /** Past months can't be edited. */
  isCurrent: boolean;
  onEdit: () => void;
}): ReactElement | null {
  if (!isCurrent) {
    return null;
  }
  return (
    <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
      <Button
        variant="ghost"
        size="sm"
        leadingIcon={<Pencil size={14} aria-hidden="true" />}
        aria-label={`Edit ${category.name}`}
        onClick={onEdit}
      >
        Edit
      </Button>
    </div>
  );
}
