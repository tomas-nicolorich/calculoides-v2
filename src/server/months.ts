// What a Group's screens read about one month, open or archived. Each function
// checks the login itself, and answers a current Member of the Group only, with
// nothing for a month the Group has no Period for.
import { isMonth } from '../calendar/months.ts';
import type { Transaction } from '../database/database.ts';
import { readMonth, type Month, type MonthMember } from '../periods/read.ts';
import type { Actor, Role } from '../permissions/permissions.ts';
import { readAsMember } from './month-access.ts';

interface ListedMember extends MonthMember {
  /** The User who is asking. */
  isSelf: boolean;
}

/** A month as a screen gets it. `calculations/period.ts` takes it as a Period. */
export interface MonthBudget extends Omit<Month, 'isArchived'> {
  /** Of the User who is asking. */
  role: Role;
  members: ListedMember[];
}

interface MonthRequest {
  groupId: string;
  /** Its first day, like `2026-03-01`. */
  month: string;
}

/**
 * The month as `actor` sees it, and whether it is archived, or nothing if the
 * Group has no Period for it.
 */
export async function budgetFor(
  transaction: Transaction,
  actor: Actor,
  { groupId, month }: MonthRequest,
): Promise<{ isArchived: boolean; budget: MonthBudget } | null> {
  const read = isMonth(month) ? await readMonth(transaction, groupId, month) : null;
  if (read === null) {
    return null;
  }
  const { isArchived, ...held } = read;
  const members = held.members.map((member) => ({
    ...member,
    isSelf: member.id === actor.memberId,
  }));
  return { isArchived, budget: { ...held, role: actor.role, members } };
}

/** Everything the month holds. */
export function monthBudget(headers: Headers, request: MonthRequest): Promise<MonthBudget | null> {
  return readAsMember(headers, request.groupId, async (transaction, actor) => {
    const found = await budgetFor(transaction, actor, request);
    return found?.budget ?? null;
  });
}

/**
 * The part of `monthBudget` about its Members: them with their incomes, the
 * month's results, which hold their Income Percentages, and the User's role.
 */
export async function monthMembers(
  headers: Headers,
  request: MonthRequest,
): Promise<Pick<MonthBudget, 'role' | 'members' | 'results'> | null> {
  const budget = await monthBudget(headers, request);
  if (budget === null) {
    return null;
  }
  const { role, members, results } = budget;
  return { role, members, results };
}
