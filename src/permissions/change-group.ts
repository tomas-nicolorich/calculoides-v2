// A change to a Group itself or to who is in it, made only if the User may make
// it at the moment of the change. Changes to a month go through periods/write.ts.
import { and, eq, isNull } from 'drizzle-orm';
import { database, type Transaction } from '../database/database.ts';
import { groups, members } from '../database/schema.ts';
import { createMissingPeriods } from '../periods/create.ts';
import { may, type Action, type Actor, type Role } from './permissions.ts';

export interface Refusal {
  outcome: 'refused';
  /** What the User still is in the Group, so that a screen can say why. */
  role: Role | null;
}

async function actorIn(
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
 * Runs `change` in a transaction that holds the Group's row, after creating the
 * missing months. Until it ends, no other such change and no write to a month
 * can run, so what it was allowed by stays true. `change` reads for itself, with
 * the transaction, whatever else decides it.
 */
export async function changeGroup<Result>(
  { groupId, userId, action }: { groupId: string; userId: string; action: Action },
  change: (transaction: Transaction, actor: Actor) => Promise<Result>,
): Promise<Result | Refusal> {
  await createMissingPeriods([groupId]);
  return database.transaction(async (transaction) => {
    // It has to be a statement of its own: the next one sees what was changed
    // while this one waited. "No key" lets rows that point at the Group be added.
    await transaction
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.id, groupId))
      .for('no key update');
    const actor = await actorIn(transaction, groupId, userId);
    if (actor === null || !may(actor, action)) {
      return { outcome: 'refused', role: actor?.role ?? null };
    }
    return change(transaction, actor);
  });
}
