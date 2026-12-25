// The rows of the permissions table that are about Savings Goals, for
// src/server/permissions.db.test.ts, which tries them. Import it only from
// database tests: it loads the app, which reads its settings on import.
import { randomUUID } from 'node:crypto';
import { currentMonth } from '../src/calendar/today.ts';
import { monthAfter } from '../src/calendar/months.ts';
import { createGoal, deleteGoal, editGoal, saveContributions } from '../src/server/savings.ts';
import { goalWith } from './rent-flat.ts';
import type { flat, Row, Who } from './flat.ts';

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

/**
 * Gives the flat one Savings Goal, in which its Owner and its Member each have a
 * Contribution of their own.
 */
export async function withGoal<Flat extends Awaited<ReturnType<typeof flat>>>(
  group: Flat,
): Promise<Flat & { goalId: string }> {
  const { Owner, Member } = group.people;
  const goalId = await goalWith(group.groupId, [Owner.memberId, Member.memberId]);
  return { ...group, goalId };
}

/** The two things a Member can do to a Contribution, and what each sends. */
const changes = [
  { verb: 'customise', amountCents: 100 },
  { verb: 'reset', amountCents: null },
];

/** A Member's own Contribution, and then another's, which is the Owner's alone. */
const contributionRows: Row<Group>[] = changes.flatMap(({ verb, amountCents }): Row<Group>[] => {
  const attemptOn =
    (of: (group: Group, who: Who) => string) =>
    async (group: Group, who: Who): Promise<boolean> => {
      const { groupId, goalId, people } = group;
      const contributions = [{ memberId: of(group, who), amountCents }];
      const sent = { groupId, goalId, contributions };
      return (await saveContributions(people[who].headers, sent)).outcome === 'done';
    };
  return [
    {
      action: `${verb} their own Contribution`,
      allowed: ['Owner', 'Member'],
      attempt: attemptOn(({ people }, who) => people[who].memberId),
    },
    {
      action: `${verb} another Member’s Contribution`,
      allowed: ['Owner'],
      attempt: attemptOn(
        ({ people }, who) => (who === 'Member' ? people.Owner : people.Member).memberId,
      ),
    },
  ];
});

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
  ...contributionRows,
];
