// The rows of the permissions table that are about records, for
// src/server/permissions.db.test.ts, which tries them. Import it only from
// database tests: it loads the app, which reads its settings on import.
import { randomUUID } from 'node:crypto';
import { currentMonth, today } from '../src/calendar/today.ts';
import { deleteAll } from '../src/server/delete-all.ts';
import { listExpenses } from '../src/server/expense-list.ts';
import { createExpense, deleteExpense, editExpense } from '../src/server/expenses.ts';
import { recordChoices } from '../src/server/record-choices.ts';
import type { MonthFlat, Row, Who } from './flat.ts';
import { transferRows, withTransfers, type TransferFlat } from './transfer-rows.ts';

/** A flat with an Expense of today for each of those its month counts. */
type RecordFlat = MonthFlat & { expenseIds: Record<Who, string> };

/** Another of the flat's Members than the one asking. */
const other = ({ people }: MonthFlat, who: Who) =>
  who === 'Member' ? people.Owner.memberId : people.Member.memberId;

/** The one asking. The outsider is no Member, so they get an ID nobody has. */
const own = ({ people }: MonthFlat, who: Who) => people[who].memberId || randomUUID();

/** What an Expense's form sends. */
function expense({ groupId, categoryId }: MonthFlat, expenseId: string, payerId: string) {
  return {
    groupId,
    expenseId,
    description: 'Bread',
    amountCents: 100,
    date: today(),
    categoryId,
    payerId,
  };
}

/** Gives the flat its Expenses and Transfers, which its Owner records. */
export async function withRecords(group: MonthFlat): Promise<RecordFlat & TransferFlat> {
  return withTransfers(await withExpenses(group));
}

async function withExpenses(group: MonthFlat): Promise<RecordFlat> {
  const record = async (who: Who) => {
    const expenseId = randomUUID();
    const { memberId } = group.people[who];
    await createExpense(group.people.Owner.headers, expense(group, expenseId, memberId));
    return expenseId;
  };
  const [owner, member, former] = [
    await record('Owner'),
    await record('Member'),
    await record('Former Member'),
  ];
  // The outsider has none, and tries the Member's.
  return {
    ...group,
    expenseIds: { Owner: owner, Member: member, 'Former Member': former, outsider: member },
  };
}

/** The Expense of another of the flat's Members than the one asking. */
const othersExpense = ({ expenseIds }: RecordFlat, who: Who) =>
  who === 'Member' ? expenseIds.Owner : expenseIds.Member;

const expenseRows: Row<RecordFlat>[] = [
  {
    action: 'record an Expense they paid',
    allowed: ['Owner', 'Member'],
    attempt: async (group, who) => {
      const input = expense(group, randomUUID(), own(group, who));
      return (await createExpense(group.people[who].headers, input)).outcome === 'done';
    },
  },
  {
    action: 'record an Expense for another Member',
    allowed: ['Owner'],
    attempt: async (group, who) => {
      const input = expense(group, randomUUID(), other(group, who));
      return (await createExpense(group.people[who].headers, input)).outcome === 'done';
    },
  },
  {
    action: 'change an Expense they paid',
    allowed: ['Owner', 'Member'],
    attempt: async (group, who) => {
      const input = expense(group, group.expenseIds[who], own(group, who));
      const changed = { ...input, amountCents: 200 };
      return (await editExpense(group.people[who].headers, changed)).outcome === 'done';
    },
  },
  {
    action: 'change another Member’s Expense',
    allowed: ['Owner'],
    attempt: async (group, who) => {
      const input = expense(group, othersExpense(group, who), other(group, who));
      const changed = { ...input, amountCents: 200 };
      return (await editExpense(group.people[who].headers, changed)).outcome === 'done';
    },
  },
  {
    action: 'change who paid an Expense',
    allowed: ['Owner'],
    attempt: async (group, who) => {
      const input = expense(group, group.expenseIds[who], other(group, who));
      return (await editExpense(group.people[who].headers, input)).outcome === 'done';
    },
  },
  {
    action: 'delete an Expense they paid',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, expenseIds, people }, who) => {
      const sent = { groupId, expenseId: expenseIds[who] };
      return (await deleteExpense(people[who].headers, sent)).outcome === 'done';
    },
  },
  {
    action: 'delete another Member’s Expense',
    allowed: ['Owner'],
    attempt: async (group, who) => {
      const sent = { groupId: group.groupId, expenseId: othersExpense(group, who) };
      return (await deleteExpense(group.people[who].headers, sent)).outcome === 'done';
    },
  },
  {
    action: 'see the Expenses of a month',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) => {
      const query = {
        groupId,
        month: currentMonth(),
        memberId: null,
        categoryId: null,
        from: null,
        to: null,
        page: 1,
      };
      return (await listExpenses(people[who].headers, query)) !== null;
    },
  },
  {
    action: 'see what the filters of a list offer',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      (await recordChoices(people[who].headers, { groupId, month: null })) !== null,
  },
];

const emptyingRows: Row<MonthFlat>[] = (['expenses', 'transfers'] as const).map((records) => ({
  action: `delete all the ${records} of a month`,
  allowed: ['Owner'],
  attempt: async ({ groupId, people }, who) => {
    const sent = { groupId, month: currentMonth(), records };
    return (await deleteAll(people[who].headers, sent)).outcome === 'done';
  },
}));

export const recordRows: Row<RecordFlat & TransferFlat>[] = [
  ...expenseRows,
  ...transferRows,
  ...emptyingRows,
];
