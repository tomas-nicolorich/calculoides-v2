// What a Group's screens read about one month, open or archived. Each function
// checks the login itself, and answers a current Member of the Group only, with
// nothing for a month the Group has no Period for.
import { isMonth } from '../calendar/months.ts';
import { readMonth, type Month, type MonthMember } from '../periods/read.ts';
import type { Role } from '../permissions/permissions.ts';
import { readAsMember } from './month-access.ts';

interface ListedMember extends MonthMember {
  /** The User who is asking. */
  isSelf: boolean;
}

/** A month as a screen gets it. `calculations/period.ts` takes it as a Period. */
interface MonthBudget extends Month {
  /** Of the User who is asking. */
  role: Role;
  members: ListedMember[];
}

interface MonthRequest {
  groupId: string;
  /** Its first day, like `2026-03-01`. */
  month: string;
}

/** Everything the month holds. */
export function monthBudget(
  headers: Headers,
  { groupId, month }: MonthRequest,
): Promise<MonthBudget | null> {
  return readAsMember(headers, groupId, async (transaction, actor) => {
    const read = isMonth(month) ? await readMonth(transaction, groupId, month) : null;
    if (read === null) {
      return null;
    }
    const members = read.members.map((member) => ({
      ...member,
      isSelf: member.id === actor.memberId,
    }));
    return { ...read, role: actor.role, members };
  });
}

/** Who the month counts, with their incomes and Income Percentages. */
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
