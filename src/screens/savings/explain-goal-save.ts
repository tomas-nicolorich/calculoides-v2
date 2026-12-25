// What to say when a Savings Goal wasn't saved or deleted.
import { monthAndYear } from '../../calendar/months.ts';
import type { submitGoal } from '../../server/savings.functions.ts';
import { refusedBecause } from '../use-save.ts';

export function explainGoalSave(result: Awaited<ReturnType<typeof submitGoal>>): string | null {
  switch (result.outcome) {
    case 'done': {
      return null;
    }
    case 'deleted': {
      return "This Savings Goal was deleted, so this wasn't saved.";
    }
    case 'month-too-early': {
      return `The Target Date has to be after ${monthAndYear(result.month)}, so this wasn't saved.`;
    }
    case 'refused': {
      break;
    }
  }
  return refusedBecause(result.role);
}
