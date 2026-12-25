// The rows of the permissions table that are about Expenses, for
// src/server/permissions-expense.db.test.ts, which gets them from record-rows.ts.
// Import it only from database tests: it loads the app, which reads its settings
// on import.
import { randomUUID } from 'node:crypto';
import { listExpenses } from '../src/server/expense-list.ts';
import { createExpense, deleteExpense, editExpense } from '../src/server/expenses.ts';
import { recordChoices } from '../src/server/record-choices.ts';
import { seen, type Row, type Who } from './flat.ts';
import { addGoneMember, expenseOf, other, own, type RecordFlat } from './records.ts';

/** The Expense of another of the flat's current Members than the one asking. */
const othersExpense = ({ records }: RecordFlat, who: Who) =>
  who === 'Member' ? records.expenseIds.Owner : records.expenseIds.Member;

const formers = (group: RecordFlat) => ({
  expenseId: group.records.expenseIds['Former Member'],
  payerId: group.people['Former Member'].memberId,
});

const recording = async (group: RecordFlat, who: Who, payerId: string) => {
  const input = expenseOf(group, randomUUID(), payerId);
  return (await createExpense(group.people[who].headers, input)).outcome;
};

/** Changes the amount of an Expense, and who paid it to `payerId`. */
const changing = async (
  group: RecordFlat,
  who: Who,
  { expenseId, payerId }: { expenseId: string; payerId: string },
) => {
  const input = { ...expenseOf(group, expenseId, payerId), amountCents: 200 };
  return (await editExpense(group.people[who].headers, input)).outcome;
};

const deleting = async ({ groupId, people }: RecordFlat, who: Who, expenseId: string) =>
  (await deleteExpense(people[who].headers, { groupId, expenseId })).outcome;

export const expenseWrites: Row<RecordFlat>[] = [
  {
    action: 'record an Expense they paid',
    allowed: ['Owner', 'Member'],
    attempt: (group, who) => recording(group, who, own(group, who)),
  },
  {
    action: 'record an Expense for another Member',
    allowed: ['Owner'],
    attempt: (group, who) => recording(group, who, other(group, who)),
  },
  {
    action: 'record an Expense that a Former Member paid',
    allowed: ['Owner'],
    attempt: (group, who) => recording(group, who, group.people['Former Member'].memberId),
  },
  {
    action: 'record an Expense for someone the month doesn’t count',
    allowed: [],
    refusals: { Owner: 'not-counted' },
    prepare: addGoneMember,
    attempt: (group, who) => recording(group, who, group.goneId),
  },
  {
    action: 'change an Expense they paid',
    allowed: ['Owner', 'Member'],
    attempt: (group, who) =>
      changing(group, who, {
        expenseId: group.records.expenseIds[who],
        payerId: own(group, who),
      }),
  },
  {
    action: 'change another Member’s Expense',
    allowed: ['Owner'],
    attempt: (group, who) =>
      changing(group, who, {
        expenseId: othersExpense(group, who),
        payerId: other(group, who),
      }),
  },
  {
    action: 'change a Former Member’s Expense',
    allowed: ['Owner'],
    attempt: (group, who) => changing(group, who, formers(group)),
  },
  {
    action: 'change who paid an Expense',
    allowed: ['Owner'],
    attempt: (group, who) =>
      changing(group, who, {
        expenseId: group.records.expenseIds[who],
        payerId: other(group, who),
      }),
  },
  {
    action: 'name themselves as payer of another Member’s Expense',
    allowed: ['Owner'],
    attempt: (group, who) =>
      changing(group, who, {
        expenseId: othersExpense(group, who),
        payerId: own(group, who),
      }),
  },
  {
    action: 'delete an Expense they paid',
    allowed: ['Owner', 'Member'],
    attempt: (group, who) => deleting(group, who, group.records.expenseIds[who]),
  },
  {
    action: 'delete another Member’s Expense',
    allowed: ['Owner'],
    attempt: (group, who) => deleting(group, who, othersExpense(group, who)),
  },
  {
    action: 'delete a Former Member’s Expense',
    allowed: ['Owner'],
    attempt: (group, who) => deleting(group, who, formers(group).expenseId),
  },
];

export const expenseReads: Row<RecordFlat>[] = [
  {
    action: 'see the Expenses of a month',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, records, people }, who) => {
      const query = {
        groupId,
        month: records.month,
        memberId: null,
        categoryId: null,
        from: null,
        to: null,
        page: 1,
      };
      return seen(await listExpenses(people[who].headers, query));
    },
  },
  {
    action: 'see what the filters of a month’s list offer',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, records, people }, who) =>
      seen(await recordChoices(people[who].headers, { groupId, month: records.month })),
  },
];
