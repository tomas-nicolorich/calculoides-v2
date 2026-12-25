// The rows of the permissions table that are about Savings Goals, for
// src/server/permissions.db.test.ts, which tries them. Import it only from
// database tests: it loads the app, which reads its settings on import.
import { randomUUID } from 'node:crypto';
import { currentMonth } from '../src/calendar/today.ts';
import { monthAfter } from '../src/calendar/months.ts';
import { createGoal, deleteGoal, editGoal } from '../src/server/savings.ts';
import { goalWith } from './rent-flat.ts';
import type { flat, Row } from './flat.ts';

type Group = Awaited<ReturnType<typeof flat>> & { goalId: string };

/** What a Savings Goal's form sends. */
function goal(groupId: string, goalId: string) {
  return {
    groupId,
    goalId,
    name: 'Holiday',
    icon: 'travel',
    targetCents: 100,
    currentCents: 0,
    targetMonth: monthAfter(currentMonth(), 1),
  };
}

/** Gives the flat one Savings Goal, in which its Member has a Contribution of their own. */
export async function withGoal<Flat extends Awaited<ReturnType<typeof flat>>>(
  group: Flat,
): Promise<Flat & { goalId: string }> {
  const goalId = await goalWith(group.groupId, [group.people.Member.memberId]);
  return { ...group, goalId };
}

export const goalRows: Row<Group>[] = [
  {
    action: 'create a Savings Goal',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) => {
      const { outcome } = await createGoal(people[who].headers, goal(groupId, randomUUID()));
      return outcome === 'done';
    },
  },
  {
    action: 'edit a Savings Goal',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, goalId, people }, who) =>
      (await editGoal(people[who].headers, goal(groupId, goalId))).outcome === 'done',
  },
  {
    action: 'delete a Savings Goal',
    allowed: ['Owner'],
    attempt: async ({ groupId, goalId, people }, who) =>
      (await deleteGoal(people[who].headers, { groupId, goalId })).outcome === 'done',
  },
];
