// What can be done with an open category. A new action is a button here.
import type { ReactElement } from 'react';
import { useParams } from '@tanstack/react-router';
import { Pencil, Trash2, Undo2 } from 'lucide-react';
import { SeeExpenses } from '../expenses/see-expenses.tsx';
import { Button } from '../ui/button.tsx';
import type { Category, CategoryDeletion } from './category-draft.ts';

/** Delete, or "Keep category" for an Ending Category. */
function DeleteOrKeep({
  category,
  deletion,
}: {
  category: Category;
  deletion: CategoryDeletion;
}): ReactElement {
  if (!category.isEnding) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="hover:text-red-600 dark:hover:text-red-400"
        leadingIcon={<Trash2 size={14} aria-hidden="true" />}
        aria-label={`Delete ${category.name}`}
        // A "Keep category" still on its way says what went wrong in the same place.
        disabled={deletion.keeping !== null}
        onClick={() => {
          deletion.remove(category);
        }}
      >
        Delete
      </Button>
    );
  }
  const saving = deletion.keeping === category.id;
  return (
    <Button
      variant="ghost"
      size="sm"
      leadingIcon={<Undo2 size={14} aria-hidden="true" />}
      disabled={deletion.keeping !== null}
      onClick={() => {
        deletion.keep(category);
      }}
    >
      {saving ? 'Saving…' : 'Keep category'}
    </Button>
  );
}

export function CategoryActions({
  category,
  isCurrent,
  onEdit,
  onCorrect,
  deletion,
}: {
  category: Category;
  /** Past months can't be edited. */
  isCurrent: boolean;
  onEdit: () => void;
  /** `null` unless this is the Owner looking at a past Open Period. */
  onCorrect: (() => void) | null;
  /** `null` unless this is the Owner looking at the current month. */
  deletion: CategoryDeletion | null;
}): ReactElement {
  const { groupId = '' } = useParams({ strict: false });
  return (
    <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
      <SeeExpenses groupId={groupId} category={category} />
      {isCurrent && (
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<Pencil size={14} aria-hidden="true" />}
          aria-label={`Edit ${category.name}`}
          onClick={onEdit}
        >
          Edit
        </Button>
      )}
      {deletion !== null && <DeleteOrKeep category={category} deletion={deletion} />}
      {onCorrect !== null && (
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={<Pencil size={14} aria-hidden="true" />}
          aria-label={`Correct amount of ${category.name}`}
          onClick={onCorrect}
        >
          Correct amount
        </Button>
      )}
    </div>
  );
}
