// The Savings Goals of a seeded Group: one On Track, one delayed by a customised
// Contribution, and one whose month has arrived.
import { and, eq } from 'drizzle-orm';
import { monthAfter } from '../src/calendar/months.ts';
import { currentMonth } from '../src/calendar/today.ts';
import { database } from '../src/database/database.ts';
import * as schema from '../src/database/schema.ts';
import { membersPage } from '../src/server/members.ts';
import { createGoal, listGoals, saveContributions } from '../src/server/savings.ts';

const goals = {
  vacation: {
    goalId: '55555555-5555-4555-8555-555555555551',
    name: 'Summer vacation',
    icon: 'palm-tree',
    targetCents: 240_000,
    currentCents: 60_000,
    monthsAway: 8,
  },
  sofa: {
    goalId: '55555555-5555-4555-8555-555555555552',
    name: 'New sofa',
    icon: 'sofa',
    targetCents: 120_000,
    currentCents: 30_000,
    monthsAway: 5,
  },
  washingMachine: {
    goalId: '55555555-5555-4555-8555-555555555553',
    name: 'Washing machine',
    icon: 'washing-machine',
    targetCents: 55_000,
    currentCents: 40_000,
    monthsAway: 1,
  },
};

/** What Ada saves toward the sofa instead of her part by Income Split. */
const customisedCents = 2000;

/** `headers` are the Owner's, and so what is customised is their own Contribution. */
async function customiseSofa(headers: Headers, groupId: string): Promise<void> {
  const page = await membersPage(headers, groupId);
  const memberId = page?.members.find((member) => member.isSelf)?.id;
  if (memberId === undefined) {
    throw new Error('The Owner is not in the Group.');
  }
  const contributions = [{ memberId, amountCents: customisedCents }];
  const sent = { groupId, goalId: goals.sofa.goalId, contributions };
  const { outcome } = await saveContributions(headers, sent);
  if (outcome !== 'done') {
    throw new Error(`The sofa's Contribution can't be seeded: ${outcome}.`);
  }
}

/** A goal's month can't be picked once it has arrived, so this moves it there. */
async function arrive(groupId: string): Promise<void> {
  const table = schema.savingsGoals;
  await database
    .update(table)
    .set({ targetMonth: currentMonth() })
    .where(and(eq(table.groupId, groupId), eq(table.id, goals.washingMachine.goalId)));
}

/**
 * Gives the Group Savings Goals to look at. `headers` are the Owner's. A Group
 * that has any goal is left as it is, so changes made since are kept.
 */
export async function seedGoals(headers: Headers, groupId: string): Promise<void> {
  const kept = await listGoals(headers, groupId);
  if (kept === null || kept.length > 0) {
    return;
  }
  for (const { monthsAway, ...fields } of Object.values(goals)) {
    const targetMonth = monthAfter(currentMonth(), monthsAway);
    // oxlint-disable-next-line eslint/no-await-in-loop -- listed in the order they were added
    const { outcome } = await createGoal(headers, { ...fields, groupId, targetMonth });
    if (outcome !== 'done') {
      throw new Error(`${fields.name} can't be seeded: ${outcome}.`);
    }
  }
  await customiseSofa(headers, groupId);
  await arrive(groupId);
}
