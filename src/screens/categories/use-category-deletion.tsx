// Delete and "Keep category", for the screen that shows a month's categories. It
// holds this above what it shows for one month, so that what went wrong stays to
// be read when the month has ended and the next one comes up.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { submitKeptCategory } from '../../server/categories.functions.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { useSave } from '../use-save.ts';
import type { Category, CategoryDeletion } from './category-draft.ts';
import { DeleteCategoryDialog } from './delete-category-dialog.tsx';
import { explainDeletion } from './explain-deletion.ts';

interface Asked {
  /** Counts the presses, so that each dialog starts afresh. */
  opening: number;
  what: 'delete' | 'keep';
  category: Category;
  /** The month the category was pressed in. */
  month: string;
  /** False once its dialog is closed. */
  open: boolean;
  /** "Keep category" was pressed again, in the dialog that says why it didn't work. */
  again: boolean;
}

/** `month` is the one on screen. */
export function useCategoryDeletion(
  groupId: string,
  month: string,
): CategoryDeletion & {
  /** Goes anywhere in the screen. */
  dialog: ReactElement | null;
} {
  // Kept after closing, so that the closing dialog keeps what it shows.
  const [asked, setAsked] = useState<Asked | null>(null);

  function ask(what: Asked['what'], category: Category): void {
    setAsked((before) => ({
      opening: (before?.opening ?? 0) + 1,
      what,
      category,
      month,
      open: true,
      again: false,
    }));
  }

  function close(): void {
    setAsked((before) => before && { ...before, open: false });
  }

  const kept = useSave(
    (sent: { categoryId: string; month: string }) =>
      submitKeptCategory({ data: { groupId, ...sent } }),
    {
      onDone: close,
      explain: (result) => explainDeletion(result, asked?.category.name ?? '', "wasn't kept"),
    },
  );

  let dialog: ReactElement | null = null;
  if (asked?.what === 'delete') {
    dialog = (
      <DeleteCategoryDialog
        key={asked.opening}
        open={asked.open}
        groupId={groupId}
        month={asked.month}
        category={asked.category}
        onClose={close}
      />
    );
  } else if (asked?.what === 'keep') {
    dialog = (
      <FormDialog
        key={asked.opening}
        open={asked.open && (kept.failure !== null || asked.again)}
        onClose={close}
        title="Keep category"
        pending={kept.pending}
        onSubmit={() => {
          setAsked({ ...asked, again: true });
          kept.save({ categoryId: asked.category.id, month: asked.month });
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
    keeping: kept.pending && asked !== null ? asked.category.id : null,
    dialog,
  };
}
