// The Savings Goals of a seeded Group: one On Track, one delayed by a customised
// Contribution, and one whose month has arrived.
import { and, eq } from 'drizzle-orm';
import { monthAfter } from '../src/calendar/months.ts';
import { currentMonth } from '../src/calendar/today.ts';
import { database } from '../src/database/database.ts';
import * as schema from '../src/database/schema.ts';
import { createGoal, listGoals } from '../src/server/savings.ts';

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

/** No screen can customise a Contribution yet, so this writes Ada's. */
async function customiseSofa(groupId: string): Promise<void> {
  const [ada] = await database
    .select({ id: schema.members.id })
    .from(schema.members)
    .innerJoin(schema.users, eq(schema.users.id, schema.members.userId))
    .where(and(eq(schema.members.groupId, groupId), eq(schema.users.email, 'ada@example.com')));
  if (ada === undefined) {
    throw new Error('Ada is not in the Group.');
  }
  const row = { groupId, goalId: goals.sofa.goalId, memberId: ada.id };
  await database
    .insert(schema.customContributions)
    .values({ ...row, amountCents: customisedCents });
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
  await customiseSofa(groupId);
  await arrive(groupId);
}
