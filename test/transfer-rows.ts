// The rows of the permissions table that are about Transfers, for
// src/server/permissions.db.test.ts, which tries them through record-rows.ts.
// Import it only from database tests: it loads the app, which reads its settings
// on import.
import { randomUUID } from 'node:crypto';
import { currentMonth, today } from '../src/calendar/today.ts';
import { listTransfers } from '../src/server/transfer-list.ts';
import { createTransfer, deleteTransfer } from '../src/server/transfers.ts';
import type { MonthFlat, Row, Who } from './flat.ts';

/** Who of the flat gives to whom. */
const pairs = {
  ownerToMember: ['Owner', 'Member'],
  memberToOwner: ['Member', 'Owner'],
  formerToOwner: ['Former Member', 'Owner'],
  memberToFormer: ['Member', 'Former Member'],
} as const;

type Pair = keyof typeof pairs;

/** A flat with a Transfer of today for each of those pairs. */
export type TransferFlat = MonthFlat & { transferIds: Record<Pair, string> };

/** What the dialog sends for a Transfer of one cent. */
function transfer(
  { groupId, categoryId }: MonthFlat,
  { giverId, receiverId }: { giverId: string; receiverId: string },
) {
  return {
    groupId,
    transferId: randomUUID(),
    categoryId,
    giverId,
    receiverId,
    amountCents: 1,
    date: today(),
  };
}

/** Gives the flat its Transfers, which its Owner records. */
export async function withTransfers<Flat extends MonthFlat>(
  group: Flat,
): Promise<Flat & TransferFlat> {
  const record = async (pair: Pair) => {
    const [giver, receiver] = pairs[pair];
    const input = transfer(group, {
      giverId: group.people[giver].memberId,
      receiverId: group.people[receiver].memberId,
    });
    await createTransfer(group.people.Owner.headers, input);
    return input.transferId;
  };
  return {
    ...group,
    transferIds: {
      ownerToMember: await record('ownerToMember'),
      memberToOwner: await record('memberToOwner'),
      formerToOwner: await record('formerToOwner'),
      memberToFormer: await record('memberToFormer'),
    },
  };
}

/** The one asking. The outsider is no Member, so they get an ID nobody has. */
const own = ({ people }: MonthFlat, who: Who) => people[who].memberId || randomUUID();

/** Another current Member than the one asking. */
const other = ({ people }: MonthFlat, who: Who) =>
  who === 'Member' ? people.Owner.memberId : people.Member.memberId;

const recording = async (
  group: TransferFlat,
  who: Who,
  members: { giverId: string; receiverId: string },
) => (await createTransfer(group.people[who].headers, transfer(group, members))).outcome === 'done';

const deleting = async ({ groupId, transferIds, people }: TransferFlat, who: Who, pair: Pair) => {
  const sent = { groupId, transferId: transferIds[pair] };
  return (await deleteTransfer(people[who].headers, sent)).outcome === 'done';
};

export const transferRows: Row<TransferFlat>[] = [
  {
    action: 'record a Transfer they give',
    allowed: ['Owner', 'Member'],
    attempt: (group, who) =>
      recording(group, who, { giverId: own(group, who), receiverId: other(group, who) }),
  },
  {
    action: 'record a Transfer they receive',
    allowed: ['Owner', 'Member'],
    attempt: (group, who) =>
      recording(group, who, { giverId: other(group, who), receiverId: own(group, who) }),
  },
  {
    action: 'record a Transfer between two other Members',
    allowed: ['Owner'],
    attempt: (group, who) => {
      // For the Owner: the Member and the Former Member.
      const { Owner, Member, 'Former Member': former } = group.people;
      const giverId = who === 'Owner' ? Member.memberId : Owner.memberId;
      return recording(group, who, { giverId, receiverId: former.memberId });
    },
  },
  {
    action: 'record a Transfer of their own with a Former Member',
    allowed: ['Owner'],
    attempt: (group, who) => {
      const receiverId = group.people['Former Member'].memberId;
      // A Former Member can't give to themselves.
      const giverId = who === 'Former Member' ? group.people.Member.memberId : own(group, who);
      return recording(group, who, { giverId, receiverId });
    },
  },
  {
    action: 'delete a Transfer they give',
    allowed: ['Owner', 'Member'],
    attempt: (group, who) =>
      deleting(group, who, who === 'Owner' ? 'ownerToMember' : 'memberToOwner'),
  },
  {
    action: 'delete a Transfer they receive',
    allowed: ['Owner', 'Member'],
    attempt: (group, who) =>
      deleting(group, who, who === 'Owner' ? 'memberToOwner' : 'ownerToMember'),
  },
  {
    action: 'delete their own Transfer with a Former Member',
    allowed: ['Owner', 'Member'],
    attempt: (group, who) =>
      deleting(group, who, who === 'Owner' ? 'formerToOwner' : 'memberToFormer'),
  },
  {
    action: 'delete a Transfer between two other Members',
    allowed: ['Owner'],
    attempt: (group, who) =>
      deleting(group, who, who === 'Owner' ? 'memberToFormer' : 'formerToOwner'),
  },
  {
    action: 'see the Transfers of a month',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) => {
      const query = {
        groupId,
        month: currentMonth(),
        memberId: null,
        categoryId: null,
        page: 1,
      };
      return (await listTransfers(people[who].headers, query)) !== null;
    },
  },
];
