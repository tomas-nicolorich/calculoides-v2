// What to say when a Savings Goal or its Contributions weren't saved, or when it
// wasn't deleted.
import { monthAndYear } from '../../calendar/months.ts';
import type { submitContributions, submitGoal } from '../../server/savings.functions.ts';
import { refusedBecause } from '../use-save.ts';

export function explainContributionsSave(
  result: Awaited<ReturnType<typeof submitContributions>>,
): string | null {
  switch (result.outcome) {
    case 'done': {
      return null;
    }
    // The card goes with the goal, so the page says it too.
    case 'deleted': {
      return "This Savings Goal was deleted, so this wasn't saved.";
    }
    case 'not-a-member': {
      return 'One of these Members has left the Group, so nothing was saved.';
    }
    case 'refused': {
      break;
    }
  }
  return refusedBecause(result.role);
}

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
