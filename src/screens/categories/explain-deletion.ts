// What to say when "Delete" or "Keep category" didn't happen.
import { monthName } from '../../calendar/months.ts';
import type { submitCategoryDeletion } from '../../server/categories.functions.ts';
import { monthRefusal } from '../month/month-refusal.ts';

type Result = Awaited<ReturnType<typeof submitCategoryDeletion>>;

/** `undone` is what didn't happen to the category called `name`. */
export function explainDeletion(
  result: Result,
  name: string,
  undone: "wasn't deleted" | "wasn't kept",
): string | null {
  switch (result.outcome) {
    case 'done': {
      return null;
    }
    case 'ended': {
      const advice = undone === "wasn't kept" ? ' You can add a new category.' : '';
      return `${monthName(result.month)} has ended, so "${name}" ${undone}.${advice}`;
    }
    case 'deleted': {
      return `"${name}" is already deleted, so it ${undone}. You can add a new category.`;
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
