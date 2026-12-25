// How a seeded Group gets its Members and their incomes.
import { and, eq } from 'drizzle-orm';
import { currentMonth } from '../src/calendar/today.ts';
import { members, periodMembers } from '../src/database/schema.ts';
import { writeToPeriods } from '../src/periods/write.ts';
import { logOut } from '../src/server/accounts.ts';
import { auth } from '../src/server/auth.ts';
import { acceptInvitation } from '../src/server/invitation-answers.ts';
import { invite, listInvitations } from '../src/server/invitations.ts';

export async function loggedInHeaders(email: string, password: string): Promise<Headers> {
  const { headers } = await auth.api.signInEmail({
    body: { email, password },
    returnHeaders: true,
  });
  const cookie = headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');
  return new Headers({ cookie });
}

/** The Owner invites the User, who accepts, unless they are a Member already. */
export async function join(
  owner: Headers,
  groupId: string,
  { email, password, incomeCents }: { email: string; password: string; incomeCents: number },
): Promise<void> {
  // "Already invited" too, after a run that stopped halfway.
  const { outcome } = await invite(owner, { groupId, email });
  if (outcome === 'already-member') {
    return;
  }
  const invitations = await listInvitations(owner, groupId);
  const invitation = invitations?.find((listed) => listed.email === email);
  if (invitation === undefined) {
    throw new Error(`${email} could not be invited: ${outcome}.`);
  }
  const headers = await loggedInHeaders(email, password);
  const answer = await acceptInvitation(headers, { invitationId: invitation.id, incomeCents });
  if (answer.outcome !== 'joined') {
    throw new Error(`${email} could not join: the Invitation is ${answer.outcome}.`);
  }
  await logOut(headers);
}

/** Sets a Member's income in the Current Period. No screen changes one yet. */
export async function setIncome(
  groupId: string,
  userId: string,
  incomeCents: number,
): Promise<void> {
  const month = currentMonth();
  const written = await writeToPeriods(groupId, [month], async (transaction) => {
    const [member] = await transaction
      .select({ id: members.id })
      .from(members)
      .where(and(eq(members.groupId, groupId), eq(members.userId, userId)));
    if (member === undefined) {
      throw new Error('The User is not a Member.');
    }
    await transaction
      .update(periodMembers)
      .set({ incomeCents })
      .where(
        and(
          eq(periodMembers.groupId, groupId),
          eq(periodMembers.month, month),
          eq(periodMembers.memberId, member.id),
        ),
      );
  });
  if (written.outcome !== 'written') {
    throw new Error(`${written.month} can't be seeded: it is ${written.outcome}.`);
  }
}
