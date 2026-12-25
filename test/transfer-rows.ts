// The rows of the permissions table that are about Transfers, for
// src/server/permissions-transfer.db.test.ts, which gets them from record-rows.ts.
// Import it only from database tests: it loads the app, which reads its settings
// on import.
import { listTransfers } from '../src/server/transfer-list.ts';
import { createTransfer, deleteTransfer } from '../src/server/transfers.ts';
import { seen, type Row, type Who } from './flat.ts';
import {
  addGoneMember,
  other,
  own,
  recordedTransfer,
  transferOf,
  type Pair,
  type RecordFlat,
} from './records.ts';

const recording = async (
  group: RecordFlat,
  who: Who,
  members: { giverId: string; receiverId: string },
) => (await createTransfer(group.people[who].headers, transferOf(group, members))).outcome;

const deleting = async ({ groupId, records, people }: RecordFlat, who: Who, pair: Pair) => {
  const sent = { groupId, transferId: records.transferIds[pair] };
  return (await deleteTransfer(people[who].headers, sent)).outcome;
};

/** Sends a recorded Transfer again with another amount, which is as near as an edit gets. */
const editing = async (group: RecordFlat, who: Who, pair: Pair) => {
  const sent = { ...recordedTransfer(group, pair), amountCents: 2 };
  return (await createTransfer(group.people[who].headers, sent)).outcome;
};

export const transferWrites: Row<RecordFlat>[] = [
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
    refusals: { Member: 'former-member' },
    attempt: (group, who) => {
      const receiverId = group.people['Former Member'].memberId;
      // A Former Member can't give to themselves.
      const giverId = who === 'Former Member' ? group.people.Member.memberId : own(group, who);
      return recording(group, who, { giverId, receiverId });
    },
  },
  {
    action: 'record a Transfer that a Former Member gives them',
    allowed: ['Owner'],
    refusals: { Member: 'former-member' },
    attempt: (group, who) => {
      const giverId = group.people['Former Member'].memberId;
      // A Former Member can't receive from themselves.
      const receiverId = who === 'Former Member' ? group.people.Member.memberId : own(group, who);
      return recording(group, who, { giverId, receiverId });
    },
  },
  {
    action: 'record a Transfer with someone the month doesn’t count',
    allowed: [],
    refusals: { Owner: 'not-counted', Member: 'not-counted' },
    prepare: addGoneMember,
    attempt: (group, who) =>
      recording(group, who, { giverId: own(group, who), receiverId: group.goneId }),
  },
  {
    action: 'edit a Transfer of their own',
    allowed: [],
    refusals: { Owner: 'recorded', Member: 'recorded' },
    attempt: (group, who) => {
      const pairOf = {
        Owner: 'ownerToMember',
        Member: 'memberToOwner',
        'Former Member': 'formerToOwner',
        outsider: 'memberToOwner',
      } as const;
      return editing(group, who, pairOf[who]);
    },
  },
  {
    action: 'edit a Transfer between two other Members',
    allowed: [],
    refusals: { Owner: 'recorded' },
    attempt: (group, who) =>
      editing(group, who, who === 'Owner' ? 'memberToFormer' : 'formerToOwner'),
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
];

export const transferReads: Row<RecordFlat>[] = [
  {
    action: 'see the Transfers of a month',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, records, people }, who) => {
      const query = {
        groupId,
        month: records.month,
        memberId: null,
        categoryId: null,
        page: 1,
      };
      return seen(await listTransfers(people[who].headers, query));
    },
  },
];
