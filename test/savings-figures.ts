// What the Savings screen shows of a Group's figures, worked out by the screen's
// own code from what the server answers. Import it only from database tests: it
// loads the app, which reads its settings on import.
import { viewOf } from '../src/screens/savings/goal-view.ts';
import { monthBudget } from '../src/server/months.ts';
import { listGoals } from '../src/server/savings.ts';

/**
 * What each Member saves toward the Group's oldest goal, by Member ID, as its
 * card shows it in `month`, the Current Period's.
 */
export async function contributionsShown(
  headers: Headers,
  { groupId, month }: { groupId: string; month: string },
): Promise<Map<string, number>> {
  const [goal] = (await listGoals(headers, groupId)) ?? [];
  const budget = await monthBudget(headers, { groupId, month });
  if (goal === undefined || budget === null) {
    throw new Error('There is no goal to show, or no month for its figures.');
  }
  return viewOf(goal, budget.members, month).contributions;
}
