// Savings Goals. They belong to the Group and not to a month, so a change holds
// the Group, and no Archive has a say in it. A goal keeps only the Contributions
// that were customised: calculations/savings.ts works out the rest from the
// incomes.
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { isMonth } from '../calendar/months.ts';
import { currentMonth } from '../calendar/today.ts';
import { isUuid, type Transaction } from '../database/database.ts';
import { customContributions, savingsGoals } from '../database/schema.ts';
import { isStorableCents } from '../money/money.ts';
import { areCurrentMembers, changeGroup, type Refusal } from '../permissions/change-group.ts';
import { mayChangeRows } from '../permissions/permissions.ts';
import { signedInUserId } from './groups.ts';
import { readAsMember } from './month-access.ts';

/** What a Savings Goal's form holds, and whose it is. */
export interface GoalInput {
  groupId: string;
  /** The browser chooses a new one, so that trying again saves the same goal. */
  goalId: string;
  name: string;
  icon: string;
  targetCents: number;
  /** The Current Amount. */
  currentCents: number;
  /** The Target Date, as its first day, like `2026-03-01`. */
  targetMonth: string;
}

/** A change to a goal that is there. */
export interface GoalChange extends Omit<GoalInput, 'targetMonth'> {
  /**
   * `null` when the form didn't touch the Target Date: what is stored stays,
   * even if someone moved it since the form opened.
   */
  targetMonth: string | null;
}

/** What `createGoal` or `editGoal` was asked. */
type Sent = { isNew: true; input: GoalInput } | { isNew: false; input: GoalChange };

type GoalSave =
  | { outcome: 'done' }
  /** The Group has no Savings Goal under this ID. */
  | { outcome: 'deleted' }
  /** The Target Date was changed to `month`, the current one, or to one before it. */
  | { outcome: 'month-too-early'; month: string }
  | Refusal;

/** A Savings Goal as a screen gets it. */
interface Goal extends Omit<GoalInput, 'groupId' | 'goalId' | 'icon'> {
  id: string;
  icon: string | null;
  /** The customised Contributions. */
  customised: { memberId: string; amountCents: number }[];
}

/** The app makes every goal's ID, so any other text is a fault. */
function checkGoalId(goalId: string): void {
  if (!isUuid(goalId)) {
    throw new Error('A Savings Goal is named by its UUID.');
  }
}

/** The fields as they are saved. */
function checked(sent: Sent): Sent {
  const { input } = sent;
  checkGoalId(input.goalId);
  const name = input.name.trim();
  const isNoMonth = input.targetMonth !== null && !isMonth(input.targetMonth);
  if (name === '' || input.icon === '' || isNoMonth) {
    throw new Error('A Savings Goal needs a name, an icon and a month.');
  }
  const amounts = [input.targetCents, input.currentCents];
  if (!amounts.every((cents) => isStorableCents(cents)) || input.targetCents === 0) {
    throw new Error('A Savings Goal has a target above 0 and a Current Amount of 0 or more.');
  }
  return sent.isNew
    ? { isNew: true, input: { ...sent.input, name } }
    : { isNew: false, input: { ...sent.input, name } };
}

/** The one goal of the Group under this ID, which `checkGoalId` has passed. */
function whereGoal(groupId: string, goalId: string) {
  return and(eq(savingsGoals.groupId, groupId), eq(savingsGoals.id, goalId));
}

/** The Group's Savings Goals, oldest first. Nothing for someone who isn't a Member of it. */
export function listGoals(headers: Headers, groupId: string): Promise<Goal[] | null> {
  return readAsMember(headers, groupId, async (transaction) => {
    const goals = await transaction
      .select()
      .from(savingsGoals)
      .where(eq(savingsGoals.groupId, groupId))
      .orderBy(asc(savingsGoals.createdAt), asc(savingsGoals.id));
    const customised = await transaction
      .select()
      .from(customContributions)
      .where(eq(customContributions.groupId, groupId));
    return goals.map(({ id, name, icon, targetCents, currentCents, targetMonth }) => ({
      id,
      name,
      icon,
      targetCents,
      currentCents,
      targetMonth,
      customised: customised
        .filter((row) => row.goalId === id)
        .map(({ memberId, amountCents }) => ({ memberId, amountCents })),
    }));
  });
}

/**
 * Writes the form's fields over the goal, or as a new one. Only a new goal may
 * be one that the Group doesn't have yet.
 */
async function store(transaction: Transaction, sent: Sent): Promise<GoalSave> {
  const { goalId: id, groupId, targetMonth, ...fields } = sent.input;
  const [kept] = await transaction
    .select({ targetMonth: savingsGoals.targetMonth })
    .from(savingsGoals)
    .where(whereGoal(groupId, id));
  if (kept === undefined && !sent.isNew) {
    return { outcome: 'deleted' };
  }
  // Asked here, with the Group held: the month can turn while the save waits.
  // A goal whose month has arrived keeps it until someone picks a later one.
  const month = currentMonth();
  if (targetMonth !== null && targetMonth <= month && targetMonth !== kept?.targetMonth) {
    return { outcome: 'month-too-early', month };
  }
  if (kept === undefined && sent.isNew) {
    const added = await transaction
      .insert(savingsGoals)
      .values({ id, groupId, ...fields, targetMonth: sent.input.targetMonth })
      // The ID is taken by a goal of another Group.
      .onConflictDoNothing()
      .returning({ id: savingsGoals.id });
    return { outcome: added.length > 0 ? 'done' : 'deleted' };
  }
  await transaction
    .update(savingsGoals)
    .set({ ...fields, ...(targetMonth !== null && { targetMonth }) })
    .where(whereGoal(groupId, id));
  return { outcome: 'done' };
}

/** Saves the form's fields, for a current Member. */
async function save(headers: Headers, asked: Sent): Promise<GoalSave> {
  const sent = checked(asked);
  const userId = await signedInUserId(headers);
  const action = sent.isNew ? 'create-goal' : 'edit-goal';
  return changeGroup({ groupId: sent.input.groupId, userId, action }, (transaction) =>
    store(transaction, sent),
  );
}

/** A new Savings Goal. Sent again after an answer that got lost, it changes the one that is there. */
export function createGoal(headers: Headers, input: GoalInput): Promise<GoalSave> {
  return save(headers, { isNew: true, input });
}

export function editGoal(headers: Headers, input: GoalChange): Promise<GoalSave> {
  return save(headers, { isNew: false, input });
}

/** Deletes the goal and, with it, its customised Contributions. */
export async function deleteGoal(
  headers: Headers,
  { groupId, goalId }: { groupId: string; goalId: string },
): Promise<{ outcome: 'done' } | Refusal> {
  checkGoalId(goalId);
  const userId = await signedInUserId(headers);
  return changeGroup({ groupId, userId, action: 'delete-goal' }, async (transaction) => {
    // Gone already, maybe by a try whose answer got lost: that is what was asked.
    await transaction.delete(savingsGoals).where(whereGoal(groupId, goalId));
    return { outcome: 'done' } as const;
  });
}

/** One Member's Contribution, as a save sends it. */
export interface ContributionChange {
  memberId: string;
  /** `null` puts the Member back on Income Split. */
  amountCents: number | null;
}

type ContributionSave =
  | { outcome: 'done' }
  /** The Group has no Savings Goal under this ID. */
  | { outcome: 'deleted' }
  /** One of them has left the Group, or was never in it. */
  | { outcome: 'not-a-member' }
  | Refusal;

/** Writes each row over the goal's customised Contribution of that Member. */
async function writeContributions(
  transaction: Transaction,
  { groupId, goalId }: { groupId: string; goalId: string },
  changes: readonly ContributionChange[],
): Promise<void> {
  const reset = changes.flatMap(({ memberId, amountCents }) =>
    amountCents === null ? [memberId] : [],
  );
  if (reset.length > 0) {
    await transaction
      .delete(customContributions)
      .where(
        and(eq(customContributions.goalId, goalId), inArray(customContributions.memberId, reset)),
      );
  }
  const customised = changes.flatMap(({ memberId, amountCents }) =>
    amountCents === null ? [] : [{ groupId, goalId, memberId, amountCents }],
  );
  if (customised.length > 0) {
    await transaction
      .insert(customContributions)
      .values(customised)
      .onConflictDoUpdate({
        target: [customContributions.goalId, customContributions.memberId],
        set: { amountCents: sql`excluded.amount_cents` },
      });
  }
}

/**
 * Customises and resets Contributions to one goal: all the rows, or none. The
 * rows of Members who aren't sent stay as they are.
 */
export async function saveContributions(
  headers: Headers,
  {
    groupId,
    goalId,
    contributions,
  }: { groupId: string; goalId: string; contributions: ContributionChange[] },
): Promise<ContributionSave> {
  if (!contributions.every((row) => row.amountCents === null || isStorableCents(row.amountCents))) {
    throw new Error('A Contribution is a whole number of cents, 0 or more.');
  }
  checkGoalId(goalId);
  const userId = await signedInUserId(headers);
  const access = { groupId, userId, action: 'change-own-contribution' } as const;
  return changeGroup(access, async (transaction, actor) => {
    const memberIds = contributions.map((row) => row.memberId);
    const actions = { own: access.action, others: 'change-others-contribution' } as const;
    if (!mayChangeRows(actor, memberIds, actions)) {
      return { outcome: 'refused', role: actor.role } as const;
    }
    if ((await transaction.$count(savingsGoals, whereGoal(groupId, goalId))) === 0) {
      return { outcome: 'deleted' } as const;
    }
    if (!(await areCurrentMembers(transaction, groupId, memberIds))) {
      return { outcome: 'not-a-member' } as const;
    }
    await writeContributions(transaction, { groupId, goalId }, contributions);
    return { outcome: 'done' } as const;
  });
}
