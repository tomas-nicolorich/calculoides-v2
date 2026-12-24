// Gives a seeded Group its other Members. No screen accepts an Invitation yet.
import { and, eq } from 'drizzle-orm';
import { currentMonth } from '../src/calendar/today.ts';
import { members, periodMembers } from '../src/database/schema.ts';
import { writeToPeriods } from '../src/periods/write.ts';

/** Puts a User into the Group and its current Period. */
export async function addMember(
  groupId: string,
  userId: string,
  incomeCents: number,
): Promise<void> {
  const month = currentMonth();
  const written = await writeToPeriods(groupId, [month], async (transaction) => {
    await transaction.insert(members).values({ groupId, userId }).onConflictDoNothing();
    const [member] = await transaction
      .select({ id: members.id })
      .from(members)
      .where(and(eq(members.groupId, groupId), eq(members.userId, userId)));
    if (member === undefined) {
      throw new Error('The Member was not saved.');
    }
    await transaction
      .insert(periodMembers)
      .values({ groupId, month, memberId: member.id, incomeCents })
      .onConflictDoUpdate({
        target: [periodMembers.groupId, periodMembers.month, periodMembers.memberId],
        set: { incomeCents },
      });
  });
  if (written.outcome !== 'written') {
    throw new Error(`${written.month} can't be seeded: it is ${written.outcome}.`);
  }
}
