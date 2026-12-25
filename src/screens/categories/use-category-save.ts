// The save of the category form, for a new category or a change to one.
import { submitCategory, submitNewCategory } from '../../server/categories.functions.ts';
import { monthRefusal } from '../month/month-refusal.ts';
import { useSave } from '../use-save.ts';
import type { fieldsOf } from './category-draft.ts';

type Result = Awaited<ReturnType<typeof submitCategory>>;

/** The form's fields, and which category of which Group they are. */
type Sent = NonNullable<ReturnType<typeof fieldsOf>> & { groupId: string; categoryId: string };

function explain(result: Result): string | null {
  switch (result.outcome) {
    case 'done': {
      return null;
    }
    case 'not-a-member': {
      return 'A Member you picked has left the Group. Check the Members and save again.';
    }
    case 'nobody-selected': {
      return 'Select at least one Member.';
    }
    case 'deleted': {
      return "This category was deleted, so this wasn't saved.";
    }
    case 'refused':
    case 'archived':
    case 'missing':
    case 'future': {
      break;
    }
  }
  return monthRefusal(result);
}

export function useCategorySave(isNew: boolean, onDone: () => void) {
  return useSave(
    ({ selection, ...input }: Sent): Promise<Result> => {
      if (!isNew) {
        return submitCategory({ data: { ...input, selection } });
      }
      // A new category's form always sends who it applies to.
      return submitNewCategory({ data: { ...input, selection: selection ?? 'everyone' } });
    },
    { onDone, explain },
  );
}
