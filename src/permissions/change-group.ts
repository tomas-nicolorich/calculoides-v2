// A change to a Group itself, to who is in it, or to what it has outside its
// months, such as a Savings Goal, made only if the User may make it at the moment
// of the change. Changes to a month go through periods/write.ts.
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { currentInstant } from '../calendar/today.ts';
import { database, isUuid, type Transaction } from '../database/database.ts';
import { groups, members } from '../database/schema.ts';
import { createMissingPeriods } from '../periods/create.ts';
import { may, type Action, type Actor, type Role } from './permissions.ts';

export interface Refusal {
  outcome: 'refused';
  /** What the User still is in the Group, so that a screen can say why. */
  role: Role | null;
}

/** The actor that a User's current Member row makes them, if they have one. */
export function actorOf(member: { id: string; isOwner: boolean } | undefined): Actor | null {
  return member === undefined
    ? null
    : { memberId: member.id, role: member.isOwner ? 'owner' : 'member' };
}

/** Who the User is in the Group at this moment. */
export async function actorIn(
  reader: Transaction | typeof database,
  groupId: string,
  userId: string,
): Promise<Actor | null> {
  const [member] = await reader
    .select({ id: members.id, isOwner: members.isOwner })
    .from(members)
    .where(and(eq(members.groupId, groupId), eq(members.userId, userId), isNull(members.leftAt)));
  return actorOf(member);
}

/** Whether each of these is a Member of the Group who hasn't left it. */
export async function areCurrentMembers(
  transaction: Transaction,
  groupId: string,
  memberIds: readonly string[],
): Promise<boolean> {
  const ids = [...new Set(memberIds)];
  if (!ids.every((id) => isUuid(id))) {
    return false;
  }
  const current = and(
    eq(members.groupId, groupId),
    inArray(members.id, ids),
    isNull(members.leftAt),
  );
  return (await transaction.$count(members, current)) === ids.length;
}

/**
 * When a change was asked for, and the month it was then. Waiting for the Group
 * can take into the next month, and another request can have created it.
 */
export interface Asked {
  at: Date;
  month: string;
}

interface Change {
  groupId: string;
  userId: string;
  action: Action;
  lock?: GroupLock;
}

/**
 * How the Group's row is held. "no key update", the default, lets rows that
 * point at the Group still be added. A delete takes "update", which doesn't.
 */
type GroupLock = 'no key update' | 'update';

/**
 * Holds the Group's row until the transaction ends, as every change to a Group
 * or to who is in it does. It is a statement of its own, so that the next one
 * sees what was changed while this one waited.
 */
export async function holdGroup(
  transaction: Transaction,
  groupId: string,
  lock: GroupLock = 'no key update',
): Promise<void> {
  await transaction.select({ id: groups.id }).from(groups).where(eq(groups.id, groupId)).for(lock);
}

/**
 * Runs `change` in a transaction that holds the Group's row, after creating the
 * missing months. Until it ends, no other such change and no write to a month
 * can run, so what it was allowed by stays true. `change` reads for itself, with
 * the transaction, whatever else decides it.
 */
export async function changeGroup<Result>(
  { groupId, userId, action, lock }: Change,
  change: (transaction: Transaction, actor: Actor, asked: Asked) => Promise<Result>,
): Promise<Result | Refusal> {
  // An ID that can't be a Group's: nobody is anything there.
  if (!isUuid(groupId)) {
    return { outcome: 'refused', role: null };
  }
  const at = currentInstant();
  const month = await createMissingPeriods([groupId]);
  return database.transaction(async (transaction) => {
    await holdGroup(transaction, groupId, lock);
    const actor = await actorIn(transaction, groupId, userId);
    if (actor === null || !may(actor, action)) {
      return { outcome: 'refused', role: actor?.role ?? null };
    }
    return change(transaction, actor, { at, month });
  });
}
