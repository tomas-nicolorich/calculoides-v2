// The rows of the permissions table that are about a month, for
// src/server/permissions.db.test.ts, which tries them. Import it only from
// database tests: it loads the app, which reads its settings on import.
import { randomUUID } from 'node:crypto';
import { currentMonth } from '../src/calendar/today.ts';
import { archiveMonth, undoArchive } from '../src/server/archives.ts';
import { createCategory, editCategory } from '../src/server/categories.ts';
import { fullMonth, listHistory } from '../src/server/history.ts';
import { monthBudget, monthMembers } from '../src/server/months.ts';
import { archive } from './categories.ts';
import { categoryDeletionRows } from './category-deletion-rows.ts';
import { addPastMonth, correctionRows } from './correction-rows.ts';
import { archivedRefusals, seen, type flat, type MonthFlat, type Row } from './flat.ts';
import { incomeRows } from './income-rows.ts';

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

/** That, with everything about the flat's category changed. */
function changedCategory({ groupId, categoryId, people }: MonthFlat) {
  return {
    ...category(groupId, categoryId),
    name: 'Bread',
    icon: 'groceries',
    amountCents: 200,
    showsAmountsOwed: true,
    selection: [people.Owner.memberId],
  };
}

/** Gives the flat its one category, which its Owner adds, and a past month. */
export async function withCategory(group: Awaited<ReturnType<typeof flat>>): Promise<MonthFlat> {
  const categoryId = randomUUID();
  await createCategory(group.people.Owner.headers, category(group.groupId, categoryId));
  const pastMonth = await addPastMonth(group.groupId);
  return { ...group, categoryId, month: currentMonth(), pastMonth };
}

/** The two changes to a category that a Member can make, each naming `month`. */
const categoryChanges: {
  action: string;
  save: (group: MonthFlat, headers: Headers, month: string) => ReturnType<typeof createCategory>;
}[] = [
  {
    action: 'create a Budget Category',
    save: ({ groupId }, headers, month) =>
      createCategory(headers, { ...category(groupId, randomUUID()), month }),
  },
  {
    action: 'edit a Budget Category',
    save: (group, headers, month) => editCategory(headers, { ...changedCategory(group), month }),
  },
];

/** From the current month on: a month that has ended takes neither. */
const categoryRows: Row<MonthFlat>[] = categoryChanges.flatMap(
  ({ action, save }): Row<MonthFlat>[] => {
    const naming =
      (monthOf: (group: MonthFlat) => string): Row<MonthFlat>['attempt'] =>
      async (group, who) =>
        (await save(group, group.people[who].headers, monthOf(group))).outcome;
    return [
      { action, allowed: ['Owner', 'Member'], attempt: naming(({ month }) => month) },
      {
        action: `${action} naming a past month`,
        allowed: [],
        refusals: { Owner: 'ended', Member: 'ended' },
        attempt: naming(({ pastMonth }) => pastMonth),
      },
      {
        action: `${action} naming an archived month`,
        allowed: [],
        refusals: archivedRefusals,
        prepare: ({ groupId, pastMonth }) => archive(groupId, pastMonth),
        attempt: naming(({ pastMonth }) => pastMonth),
      },
    ];
  },
);

/** The reads of one month that the dashboard and History make. */
const monthReads: {
  what: string;
  read: (headers: Headers, request: { groupId: string; month: string }) => Promise<unknown>;
}[] = [
  { what: 'the Members and incomes', read: monthMembers },
  { what: 'the budget', read: monthBudget },
  { what: 'the History page', read: fullMonth },
];

const sightRows: Row<MonthFlat>[] = monthReads.flatMap(({ what, read }): Row<MonthFlat>[] => {
  const reading =
    (monthOf: (group: MonthFlat) => string): Row<MonthFlat>['attempt'] =>
    async (group, who) => {
      const request = { groupId: group.groupId, month: monthOf(group) };
      return seen(await read(group.people[who].headers, request));
    };
  const past = reading(({ pastMonth }) => pastMonth);
  return [
    {
      action: `see ${what} of the current month`,
      allowed: ['Owner', 'Member'],
      attempt: reading(({ month }) => month),
    },
    { action: `see ${what} of a past month`, allowed: ['Owner', 'Member'], attempt: past },
    {
      action: `see ${what} of an archived month`,
      allowed: ['Owner', 'Member'],
      prepare: ({ groupId, pastMonth }) => archive(groupId, pastMonth),
      attempt: past,
    },
  ];
});

export const monthRows: Row<MonthFlat>[] = [
  ...correctionRows,
  ...categoryDeletionRows,
  ...categoryRows,
  ...sightRows,
  ...incomeRows,
  {
    action: 'archive a past month',
    allowed: ['Owner'],
    attempt: async ({ groupId, pastMonth: month, people }, who) =>
      (await archiveMonth(people[who].headers, { groupId, month })).outcome,
  },
  {
    action: 'undo the Archive of a past month',
    allowed: ['Owner'],
    prepare: ({ groupId, pastMonth }) => archive(groupId, pastMonth),
    attempt: async ({ groupId, pastMonth: month, people }, who) =>
      (await undoArchive(people[who].headers, { groupId, month })).outcome,
  },
  {
    action: 'see the History list',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      seen(await listHistory(people[who].headers, groupId)),
  },
  {
    action: 'see an archived month on the History list',
    allowed: ['Owner', 'Member'],
    prepare: ({ groupId, pastMonth }) => archive(groupId, pastMonth),
    attempt: async ({ groupId, pastMonth, people }, who) => {
      const months = await listHistory(people[who].headers, groupId);
      const listed = months?.find(({ month }) => month === pastMonth);
      return listed?.isArchived === false ? 'listed as open' : seen(listed ?? null);
    },
  },
];
