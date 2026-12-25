// The records of the permissions table's flat: whose each one is, and what a form
// sends for one. Import it only from database tests: it loads the app, which
// reads its settings on import.
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { database } from '../src/database/database.ts';
import { members, users } from '../src/database/schema.ts';
import { createExpense } from '../src/server/expenses.ts';
import { createTransfer } from '../src/server/transfers.ts';
import type { MonthFlat, Who } from './flat.ts';

/** Who of the flat gives to whom. */
const pairs = {
  ownerToMember: ['Owner', 'Member'],
  memberToOwner: ['Member', 'Owner'],
  formerToOwner: ['Former Member', 'Owner'],
  memberToFormer: ['Member', 'Former Member'],
} as const;

export type Pair = keyof typeof pairs;

/**
 * The records of one month: an Expense of each of those it counts, and a
 * Transfer for each pair.
 */
export interface Records {
  month: string;
  /** The day each of them has. */
  date: string;
  expenseIds: Record<Who, string>;
  transferIds: Record<Pair, string>;
}

/** The flat with the records of the month that an action is tried in. */
export type RecordFlat = MonthFlat & {
  records: Records;
  /** The ID of a Member whom no month counts, once `addGoneMember` has run. */
  goneId: string;
};

/** The IDs of a month's records, before `record` records them. */
export function chooseRecords(month: string, date: string): Records {
  const member = randomUUID();
  return {
    month,
    date,
    // The outsider has none, and tries the Member's.
    expenseIds: {
      Owner: randomUUID(),
      Member: member,
      'Former Member': randomUUID(),
      outsider: member,
    },
    transferIds: {
      ownerToMember: randomUUID(),
      memberToOwner: randomUUID(),
      formerToOwner: randomUUID(),
      memberToFormer: randomUUID(),
    },
  };
}

/** A Former Member who left before any month of the Group, under the ID `goneId`. */
export async function addGoneMember({ groupId, goneId }: RecordFlat): Promise<void> {
  const userId = randomUUID();
  await database
    .insert(users)
    .values({ id: userId, name: 'Gus Gone', email: `${userId}@example.com` });
  // The database says when, because test helpers don't read the clock.
  await database.insert(members).values({ id: goneId, groupId, userId, leftAt: sql`now()` });
}

/** The one asking. The outsider is no Member, so they get an ID nobody has. */
export const own = ({ people }: MonthFlat, who: Who) => people[who].memberId || randomUUID();

/** Another current Member than the one asking. */
export const other = ({ people }: MonthFlat, who: Who) =>
  who === 'Member' ? people.Owner.memberId : people.Member.memberId;

/** What an Expense's form sends. */
export function expenseOf(
  { groupId, categoryId, records }: RecordFlat,
  expenseId: string,
  payerId: string,
) {
  return {
    groupId,
    expenseId,
    description: 'Bread',
    amountCents: 100,
    date: records.date,
    categoryId,
    payerId,
  };
}

/** What the dialog sends for a Transfer of one cent. */
export function transferOf(
  { groupId, categoryId, records }: RecordFlat,
  {
    giverId,
    receiverId,
    transferId = randomUUID(),
  }: { giverId: string; receiverId: string; transferId?: string },
) {
  return {
    groupId,
    transferId,
    categoryId,
    giverId,
    receiverId,
    amountCents: 1,
    date: records.date,
  };
}

/** What was sent when the Transfer of this pair was recorded. */
export function recordedTransfer(group: RecordFlat, pair: Pair) {
  const [giver, receiver] = pairs[pair];
  return transferOf(group, {
    giverId: group.people[giver].memberId,
    receiverId: group.people[receiver].memberId,
    transferId: group.records.transferIds[pair],
  });
}

/** Records `group.records`, which the Owner does. */
export async function record(group: RecordFlat): Promise<void> {
  const { headers } = group.people.Owner;
  for (const who of ['Owner', 'Member', 'Former Member'] as const) {
    const id = group.records.expenseIds[who];
    // oxlint-disable-next-line eslint/no-await-in-loop -- one after another, in this order
    await createExpense(headers, expenseOf(group, id, group.people[who].memberId));
  }
  for (const pair of [
    'ownerToMember',
    'memberToOwner',
    'formerToOwner',
    'memberToFormer',
  ] as const) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- the same
    await createTransfer(headers, recordedTransfer(group, pair));
  }
}
