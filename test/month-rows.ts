// The rows of the permissions table that are about a month, for
// src/server/permissions.db.test.ts, which tries them. Import it only from
// database tests: it loads the app, which reads its settings on import.
import { randomUUID } from 'node:crypto';
import { currentMonth } from '../src/calendar/today.ts';
import { createCategory, editCategory } from '../src/server/categories.ts';
import { changeIncomes } from '../src/server/incomes.ts';
import { monthBudget, monthMembers } from '../src/server/months.ts';
import type { flat, Who } from './flat.ts';

export interface Row<Group> {
  action: string;
  allowed: Who[];
  /** Tries it, and says whether the server did it. */
  attempt: (group: Group, who: Who) => Promise<boolean>;
}

/** A flat with a category in its current month. */
type MonthFlat = Awaited<ReturnType<typeof flat>> & { categoryId: string };

/** What a category's form sends. */
function category(groupId: string, categoryId: string) {
  return {
    groupId,
    categoryId,
    name: 'Food',
    icon: 'food',
    amountCents: 100,
    showsAmountsOwed: false,
    selection: 'everyone' as const,
  };
}

/** Gives the flat its one category, which its Owner adds. */
export async function withCategory(group: Awaited<ReturnType<typeof flat>>): Promise<MonthFlat> {
  const categoryId = randomUUID();
  await createCategory(group.people.Owner.headers, category(group.groupId, categoryId));
  return { ...group, categoryId };
}

export const monthRows: Row<MonthFlat>[] = [
  {
    action: 'create a Budget Category',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) => {
      const input = category(groupId, randomUUID());
      return (await createCategory(people[who].headers, input)).outcome === 'done';
    },
  },
  {
    action: 'edit a Budget Category',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, categoryId, people }, who) => {
      const input = category(groupId, categoryId);
      return (await editCategory(people[who].headers, input)).outcome === 'done';
    },
  },
  {
    action: 'see the Members and incomes of a month',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      (await monthMembers(people[who].headers, { groupId, month: currentMonth() })) !== null,
  },
  {
    action: 'see the budget of a month',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      (await monthBudget(people[who].headers, { groupId, month: currentMonth() })) !== null,
  },
  {
    action: 'change their own income',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) => {
      const incomes = [{ memberId: people[who].memberId, incomeCents: 100 }];
      return (await changeIncomes(people[who].headers, { groupId, incomes })).outcome === 'done';
    },
  },
  {
    action: 'change another Member’s income',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) => {
      const { memberId } = who === 'Member' ? people.Owner : people.Member;
      const incomes = [{ memberId, incomeCents: 100 }];
      return (await changeIncomes(people[who].headers, { groupId, incomes })).outcome === 'done';
    },
  },
];
