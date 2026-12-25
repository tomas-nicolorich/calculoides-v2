// The Members page: who is in the Group, what its Owner changes there, and leaving
// it. Every function checks the login itself, and asks the permissions module what
// the User may do.
import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import { memberFigures } from '../calculations/period.ts';
import { database, isUuid, type Transaction } from '../database/database.ts';
import { customContributions, groups, members, periodMembers, users } from '../database/schema.ts';
import { createMissingPeriods } from '../periods/create.ts';
import { openPeriods } from '../periods/read.ts';
import {
  actorIn,
  actorOf,
  changeGroup,
  type Asked,
  type Refusal,
} from '../permissions/change-group.ts';
import { may, type Actor, type Role } from '../permissions/permissions.ts';
import { signedInUserId } from './groups.ts';
import { ifEnded, type Ended } from './month-access.ts';

interface ListedMember {
  id: string;
  name: string;
  email: string;
  isOwner: boolean;
  /** The User who is asking. */
  isSelf: boolean;
}

interface MembersPage {
  name: string;
  /** Of the User who is asking. */
  role: Role;
  /** Current Members, in the order they joined. */
  members: ListedMember[];
}

/** The Group's page of Members, or nothing if the User may not see it. */
export async function membersPage(headers: Headers, groupId: string): Promise<MembersPage | null> {
  const userId = await signedInUserId(headers);
  if (!isUuid(groupId)) {
    return null;
  }
  const rows = await database
    .select({
      groupName: groups.name,
      id: members.id,
      userId: members.userId,
      name: users.name,
      email: users.email,
      isOwner: members.isOwner,
    })
    .from(groups)
    .innerJoin(members, and(eq(members.groupId, groups.id), isNull(members.leftAt)))
    .innerJoin(users, eq(users.id, members.userId))
    .where(eq(groups.id, groupId))
    .orderBy(asc(members.joinedAt), asc(members.id));

  const actor = actorOf(rows.find((row) => row.userId === userId));
  if (actor === null || !may(actor, 'see-members')) {
    return null;
  }
  return {
    name: rows[0]?.groupName ?? '',
    role: actor.role,
    members: rows.map(({ id, name, email, isOwner }) => ({
      id,
      name,
      email,
      isOwner,
      isSelf: id === actor.memberId,
    })),
  };
}

interface DepartureBalances {
  /** A departure in it counts until its end. */
  currentMonth: string;
  /** What the Member paid minus their Budget Quotas, in each Open Period that counts them. */
  balances: { month: string; cents: number }[];
}

/**
 * What a Member should see before they leave, or the Owner before removing them.
 * Nothing if the User may do neither to them.
 */
export async function departureBalances(
  headers: Headers,
  { groupId, memberId }: { groupId: string; memberId: string },
): Promise<DepartureBalances | null> {
  const userId = await signedInUserId(headers);
  if (!isUuid(groupId)) {
    return null;
  }
  const currentMonth = await createMissingPeriods([groupId]);
  return database.transaction(
    async (transaction) => {
      const actor = await actorIn(transaction, groupId, userId);
      const action = actor?.memberId === memberId ? 'leave-group' : 'remove-member';
      if (!may(actor, action) || !(await isCurrentMember(transaction, groupId, memberId))) {
        return null;
      }
      const balances = (await openPeriods(transaction, groupId)).flatMap(({ month, period }) => {
        const figures = memberFigures(period).get(memberId);
        return figures === undefined ? [] : [{ month, cents: figures.settlement }];
      });
      return { currentMonth, balances };
    },
    // One state of the Group, although it takes several queries to read.
    { isolationLevel: 'repeatable read' },
  );
}

/** Gives the Group another name. */
export async function renameGroup(
  headers: Headers,
  input: { groupId: string; name: string },
): Promise<{ outcome: 'done' } | Refusal> {
  const userId = await signedInUserId(headers);
  const { groupId } = input;
  const name = input.name.trim();
  if (name === '') {
    throw new Error('A Group needs a name.');
  }
  return changeGroup({ groupId, userId, action: 'rename-group' }, async (transaction) => {
    await transaction.update(groups).set({ name }).where(eq(groups.id, groupId));
    return { outcome: 'done' } as const;
  });
}

/**
 * Makes another current Member the Owner, and the Owner an ordinary Member. The
 * new Owner doesn't have to accept.
 */
export function changeOwner(
  headers: Headers,
  chosen: { groupId: string; memberId: string },
): Promise<MemberChange | Refusal> {
  return changeMember(
    headers,
    { ...chosen, action: 'change-owner' },
    async (transaction, actor) => {
      await handOver(transaction, { from: actor.memberId, to: chosen.memberId });
      return { outcome: 'done' } as const;
    },
  );
}

type MemberChange = { outcome: 'done' | 'not-a-member' };

/** Something the Owner does to one current Member of the Group. */
async function changeMember<Result>(
  headers: Headers,
  {
    groupId,
    memberId,
    action,
  }: { groupId: string; memberId: string; action: 'change-owner' | 'remove-member' },
  change: (transaction: Transaction, actor: Actor, asked: Asked) => Promise<Result>,
): Promise<Result | { outcome: 'not-a-member' } | Refusal> {
  const userId = await signedInUserId(headers);
  return changeGroup({ groupId, userId, action }, async (transaction, actor, asked) => {
    if (!(await isCurrentMember(transaction, groupId, memberId))) {
      return { outcome: 'not-a-member' } as const;
    }
    return change(transaction, actor, asked);
  });
}

async function handOver(
  transaction: Transaction,
  { from, to }: { from: string; to: string },
): Promise<void> {
  // In this order: the database allows no second Owner, not even for a moment.
  await transaction.update(members).set({ isOwner: false }).where(eq(members.id, from));
  await transaction.update(members).set({ isOwner: true }).where(eq(members.id, to));
}

async function isCurrentMember(
  transaction: Transaction,
  groupId: string,
  memberId: string,
): Promise<boolean> {
  const current = and(
    eq(members.groupId, groupId),
    eq(members.id, memberId),
    isNull(members.leftAt),
  );
  return isUuid(memberId) && (await transaction.$count(members, current)) > 0;
}

/**
 * Makes a current Member a Former Member. Their row, their records and their
 * place in the months up to the one they leave in stay. A later month doesn't
 * count them, whether it exists already or is created from now on.
 */
async function makeFormer(
  transaction: Transaction,
  { groupId, memberId, at, month }: Asked & { groupId: string; memberId: string },
): Promise<void> {
  await transaction.update(members).set({ leftAt: at }).where(eq(members.id, memberId));
  // A later month is there only if another request created it while this one
  // waited. The Group is held now, so no month is added from here on.
  await transaction
    .delete(periodMembers)
    .where(
      and(
        eq(periodMembers.groupId, groupId),
        eq(periodMembers.memberId, memberId),
        gt(periodMembers.month, month),
      ),
    );
  // Their Contributions stop at once. The database keeps them by itself,
  // because the Member's row stays.
  await transaction
    .delete(customContributions)
    .where(
      and(eq(customContributions.groupId, groupId), eq(customContributions.memberId, memberId)),
    );
}

type LeaveOutcome =
  | 'done'
  /** The chosen next Owner isn't a current Member. */
  | 'not-a-member'
  /** The User is the Owner, and didn't choose who takes over. */
  | 'needs-next-owner'
  /** A Group keeps a Member, so the last one can only delete it. */
  | 'last-member';

/** Gives the Owner role to the chosen Member, or says why it can't be done. */
async function passOwnership(
  transaction: Transaction,
  groupId: string,
  { from, to }: { from: string; to: string | undefined },
): Promise<Exclude<LeaveOutcome, 'done'> | null> {
  const current = and(eq(members.groupId, groupId), isNull(members.leftAt));
  if ((await transaction.$count(members, current)) === 1) {
    return 'last-member';
  }
  if (to === undefined) {
    return 'needs-next-owner';
  }
  if (to === from || !(await isCurrentMember(transaction, groupId, to))) {
    return 'not-a-member';
  }
  await handOver(transaction, { from, to });
  return null;
}

/**
 * Leaves the Group. An Owner says who takes over, and both happen or neither
 * does. A balance doesn't stand in the way. `month` is the one the dialog said
 * they still count in. `nextOwnerId` means nothing from someone who isn't the
 * Owner.
 */
export async function leaveGroup(
  headers: Headers,
  { groupId, month, nextOwnerId }: { groupId: string; month: string; nextOwnerId?: string },
): Promise<{ outcome: LeaveOutcome } | Ended | Refusal> {
  const userId = await signedInUserId(headers);
  return changeGroup(
    { groupId, userId, action: 'leave-group' },
    async (transaction, actor, asked) => {
      const ended = ifEnded(month, asked.month);
      if (ended !== null) {
        return ended;
      }
      if (actor.role === 'owner') {
        const handover = { from: actor.memberId, to: nextOwnerId };
        const blocked = await passOwnership(transaction, groupId, handover);
        if (blocked !== null) {
          return { outcome: blocked };
        }
      }
      await makeFormer(transaction, { ...asked, groupId, memberId: actor.memberId });
      return { outcome: 'done' } as const;
    },
  );
}

/**
 * Removes another Member from the Group. Their balances don't stand in the way.
 * `month` is the one the dialog said they still count in.
 */
export function removeMember(
  headers: Headers,
  { groupId, month, memberId }: { groupId: string; month: string; memberId: string },
): Promise<MemberChange | Ended | Refusal> {
  return changeMember(
    headers,
    { groupId, memberId, action: 'remove-member' },
    async (transaction, actor, asked) => {
      // No screen offers it, and it would leave the Group without an Owner.
      if (memberId === actor.memberId) {
        throw new Error('Leave the Group instead of removing yourself.');
      }
      const ended = ifEnded(month, asked.month);
      if (ended !== null) {
        return ended;
      }
      await makeFormer(transaction, { ...asked, groupId, memberId });
      return { outcome: 'done' } as const;
    },
  );
}
