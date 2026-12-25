// Delete and "Keep category", for the screen that shows a month's categories. It
// holds this above what it shows for one month, so that what went wrong stays to
// be read when the month has ended and the next one comes up.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { submitKeptCategory } from '../../server/categories.functions.ts';
import type { Category } from '../month/queries.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { useOpening } from '../use-opening.ts';
import { useSave } from '../use-save.ts';
import type { CategoryDeletion } from './category-draft.ts';
import { DeleteCategoryDialog } from './delete-category-dialog.tsx';
import { explainDeletion } from './explain-deletion.ts';

interface Asked {
  what: 'delete' | 'keep';
  category: Category;
  /** The month the category was pressed in. */
  month: string;
}

/** `month` is the one on screen. */
export function useCategoryDeletion(
  groupId: string,
  month: string,
): CategoryDeletion & {
  /** Goes anywhere in the screen. */
  dialog: ReactElement | null;
} {
  const asked = useOpening<Asked>();
  // "Keep category" was pressed again, in the dialog that says why it didn't work.
  const [again, setAgain] = useState(false);
  const { shown } = asked;

  function ask(what: Asked['what'], category: Category): void {
    setAgain(false);
    asked.show({ what, category, month });
  }

  const kept = useSave(
    (sent: { categoryId: string; month: string }) =>
      submitKeptCategory({ data: { groupId, ...sent } }),
    {
      onDone: asked.close,
      explain: (result) => explainDeletion(result, shown?.category.name ?? '', "wasn't kept"),
    },
  );

  let dialog: ReactElement | null = null;
  if (shown?.what === 'delete') {
    dialog = (
      <DeleteCategoryDialog
        key={asked.opening}
        open={asked.open}
        groupId={groupId}
        month={shown.month}
        category={shown.category}
        onClose={asked.close}
      />
    );
  } else if (shown?.what === 'keep') {
    dialog = (
      <FormDialog
        key={asked.opening}
        open={asked.open && (kept.failure !== null || again)}
        onClose={asked.close}
        title="Keep category"
        pending={kept.pending}
        onSubmit={() => {
          setAgain(true);
          kept.save({ categoryId: shown.category.id, month: shown.month });
        }}
        failure={kept.failure}
        submit={{ label: 'Keep category', disabled: kept.blocked }}
      />
    );
  }

  return {
    remove: (category) => {
      ask('delete', category);
    },
    keep: (category) => {
      ask('keep', category);
      kept.save({ categoryId: category.id, month });
    },
    keeping: kept.pending ? (shown?.category.id ?? null) : null,
    dialog,
  };
}
