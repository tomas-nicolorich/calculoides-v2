// How a seeded Group gets its Members and their incomes.
import { and, eq } from 'drizzle-orm';
import { currentMonth } from '../src/calendar/today.ts';
import { database } from '../src/database/database.ts';
import { members } from '../src/database/schema.ts';
import { logOut } from '../src/server/accounts.ts';
import { auth } from '../src/server/auth.ts';
import { changeIncomes } from '../src/server/incomes.ts';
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

/** The User sets their own income in the Current Period. */
export async function setOwnIncome(
  headers: Headers,
  groupId: string,
  { userId, incomeCents }: { userId: string; incomeCents: number },
): Promise<void> {
  const [member] = await database
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.groupId, groupId), eq(members.userId, userId)));
  if (member === undefined) {
    throw new Error('The User is not a Member.');
  }
  const incomes = [{ memberId: member.id, incomeCents }];
  const { outcome } = await changeIncomes(headers, { groupId, month: currentMonth(), incomes });
  if (outcome !== 'done') {
    throw new Error(`The income can't be seeded: ${outcome}.`);
  }
}
