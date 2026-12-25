// The rows of the permissions table that are about a month, for
// src/server/permissions.db.test.ts, which tries them. Import it only from
// database tests: it loads the app, which reads its settings on import.
import { randomUUID } from 'node:crypto';
import { currentMonth } from '../src/calendar/today.ts';
import { archiveMonth, undoArchive } from '../src/server/archives.ts';
import { createCategory, editCategory } from '../src/server/categories.ts';
import { fullMonth, listHistory } from '../src/server/history.ts';
import { changeIncomes } from '../src/server/incomes.ts';
import { monthBudget, monthMembers } from '../src/server/months.ts';
import { archive } from './categories.ts';
import { categoryDeletionRows } from './category-deletion-rows.ts';
import { addPastMonth, correctionRows } from './correction-rows.ts';
import type { flat, MonthFlat, Row } from './flat.ts';

export type { Row } from './flat.ts';

/** What a category's form sends. */
function category(groupId: string, categoryId: string) {
  return {
    groupId,
    month: currentMonth(),
    categoryId,
    name: 'Food',
    icon: 'food',
    amountCents: 100,
    showsAmountsOwed: false,
    selection: 'everyone' as const,
  };
}

/** Gives the flat its one category, which its Owner adds, and a past month. */
export async function withCategory(group: Awaited<ReturnType<typeof flat>>): Promise<MonthFlat> {
  const categoryId = randomUUID();
  await createCategory(group.people.Owner.headers, category(group.groupId, categoryId));
  const pastMonth = await addPastMonth(group.groupId);
  return { ...group, categoryId, month: currentMonth(), pastMonth };
}

export const monthRows: Row<MonthFlat>[] = [
  ...correctionRows,
  ...categoryDeletionRows,
  {
    action: 'archive a past month',
    allowed: ['Owner'],
    attempt: async ({ groupId, pastMonth: month, people }, who) =>
      (await archiveMonth(people[who].headers, { groupId, month })).outcome === 'done',
  },
  {
    action: 'undo the Archive of a past month',
    allowed: ['Owner'],
    prepare: ({ groupId, pastMonth }) => archive(groupId, pastMonth),
    attempt: async ({ groupId, pastMonth: month, people }, who) =>
      (await undoArchive(people[who].headers, { groupId, month })).outcome === 'done',
  },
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
    action: 'see the History list',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      (await listHistory(people[who].headers, groupId)) !== null,
  },
  {
    action: 'see the History page of a past month',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, pastMonth, people }, who) =>
      (await fullMonth(people[who].headers, { groupId, month: pastMonth })) !== null,
  },
  {
    action: 'change their own income',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) => {
      const incomes = [{ memberId: people[who].memberId, incomeCents: 100 }];
      const sent = { groupId, month: currentMonth(), incomes };
      return (await changeIncomes(people[who].headers, sent)).outcome === 'done';
    },
  },
  {
    action: 'change another Member’s income',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) => {
      const { memberId } = who === 'Member' ? people.Owner : people.Member;
      const incomes = [{ memberId, incomeCents: 100 }];
      const sent = { groupId, month: currentMonth(), incomes };
      return (await changeIncomes(people[who].headers, sent)).outcome === 'done';
    },
  },
];
