// A change to a Group itself or to who is in it, made only if the User may make
// it at the moment of the change. Changes to a month go through periods/write.ts.
import { and, eq, isNull } from 'drizzle-orm';
import { currentInstant } from '../calendar/today.ts';
import { database, type Transaction } from '../database/database.ts';
import { groups, members } from '../database/schema.ts';
import { createMissingPeriods } from '../periods/create.ts';
import { may, type Action, type Actor, type Role } from './permissions.ts';

export interface Refusal {
  outcome: 'refused';
  /** What the User still is in the Group, so that a screen can say why. */
  role: Role | null;
}

/** Who the User is in the Group at this moment. */
export async function actorIn(
  transaction: Transaction,
  groupId: string,
  userId: string,
): Promise<Actor | null> {
  const [member] = await transaction
    .select({ memberId: members.id, isOwner: members.isOwner })
    .from(members)
    .where(and(eq(members.groupId, groupId), eq(members.userId, userId), isNull(members.leftAt)));
  return member === undefined
    ? null
    : { memberId: member.memberId, role: member.isOwner ? 'owner' : 'member' };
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
  /**
   * How the Group's row is held. "no key update", the default, lets rows that
   * point at the Group still be added. A delete takes "update", which doesn't.
   */
  lock?: 'no key update' | 'update';
}

/**
 * Runs `change` in a transaction that holds the Group's row, after creating the
 * missing months. Until it ends, no other such change and no write to a month
 * can run, so what it was allowed by stays true. `change` reads for itself, with
 * the transaction, whatever else decides it.
 */
export async function changeGroup<Result>(
  { groupId, userId, action, lock = 'no key update' }: Change,
  change: (transaction: Transaction, actor: Actor, asked: Asked) => Promise<Result>,
): Promise<Result | Refusal> {
  const at = currentInstant();
  const month = await createMissingPeriods([groupId]);
  return database.transaction(async (transaction) => {
    // It has to be a statement of its own: the next one sees what was changed
    // while this one waited.
    await transaction
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.id, groupId))
      .for(lock);
    const actor = await actorIn(transaction, groupId, userId);
    if (actor === null || !may(actor, action)) {
      return { outcome: 'refused', role: actor?.role ?? null };
    }
    return change(transaction, actor, { at, month });
  });
}
