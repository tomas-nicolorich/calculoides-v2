// What database tests of answering an Invitation share. Import it only from them:
// it loads the app, which reads its settings on import.
import { randomUUID } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { currentMonth } from '../src/calendar/today.ts';
import { database } from '../src/database/database.ts';
import { attempts, invitations, members, periodMembers, users } from '../src/database/schema.ts';
import { removeInvitation, resendInvitation } from '../src/server/invitations.ts';
import { periodOf } from './groups.ts';
import {
  invitationEmails,
  invited,
  newAddress,
  outbox,
  sha256,
  tokenSentTo,
} from './invitations.ts';
import { linkSentTo } from './outbox.ts';
import { signedIn } from './users.ts';

/** Every email an address has had, oldest first. */
export const emailsSentTo = invitationEmails;

/** The newest confirmation link emailed to an address. */
export function confirmationLinkTo(address: string): Promise<string> {
  return linkSentTo(outbox, address);
}

/** The tests of a file share their Users, and so what each may still send. */
export async function forgetAttempts(): Promise<void> {
  await database.delete(attempts);
}

/** An Invitation to a Group of the usual four, and what the Owner can do with it. */
export async function linkFor(address = newAddress()) {
  const group = await invited(address);
  const { groupId, invitationId, people } = group;
  const chosen = { groupId, invitationId };
  return {
    address,
    group,
    token: await tokenSentTo(address),
    cancel: () => removeInvitation(people.Owner.headers, chosen),
    resend: () => resendInvitation(people.Owner.headers, chosen),
    // The database says when, because test helpers don't read the clock.
    expire: () =>
      database
        .update(invitations)
        .set({ expiresAt: sql`now() - interval '1 day'` })
        .where(eq(invitations.id, invitationId)),
  };
}

/** The same, for someone who is logged in with the invited email. */
export async function invitee() {
  const address = newAddress();
  const headers = await signedIn('Ida Invited', address);
  return { ...(await linkFor(address)), headers };
}

/** The incomes the invited User has in the current month. */
export async function incomesOf(groupId: string, name = 'Ida Invited'): Promise<number[]> {
  const { members: counted } = await periodOf(groupId, currentMonth());
  return counted.filter((member) => member.name === name).map((member) => member.incomeCents);
}

/**
 * A second Invitation to someone who has joined, as a change of email would
 * allow. Returns the token of its link.
 */
export async function invitedAgain(
  address: string,
  { groupId, people }: Awaited<ReturnType<typeof invited>>,
): Promise<string> {
  const token = randomUUID();
  await database.insert(invitations).values({
    groupId,
    email: address,
    tokenHash: sha256(token),
    sentBy: people.Owner.userId,
    expiresAt: sql`now() + interval '7 days'`,
  });
  return token;
}

/** The Member records and counted months of everyone but the Owner and Former Member. */
export async function recordsOf(groupId: string): Promise<{ members: number; months: number }> {
  const notOwner = and(eq(members.groupId, groupId), eq(members.isOwner, false));
  return {
    members: await database.$count(members, notOwner),
    months: await database.$count(periodMembers, eq(periodMembers.groupId, groupId)),
  };
}

/** Every User there is, by email. */
export async function usersSaved(): Promise<{ email: string; name: string; confirmed: boolean }[]> {
  const rows = await database
    .select({ email: users.email, name: users.name, confirmed: users.emailVerified })
    .from(users);
  return rows.toSorted((a, b) => a.email.localeCompare(b.email));
}
