// The email of an Invitation: its link, `<app>/invitations/<token>`, the limits
// on sending it, and how long it waits for an answer. Only the email holds the
// token. The database holds its hash, and finds the Invitation by it.
import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, type SQL } from 'drizzle-orm';
import { currentInstant, secondsFromNow } from '../calendar/today.ts';
import { database } from '../database/database.ts';
import { invitations } from '../database/schema.ts';
import { emailLeft, sendInvitationEmail } from '../email/send.tsx';
import { readSettings } from '../settings/settings.ts';
import { countAttempt } from './attempts.ts';

/** An Invitation lasts this long after it was last sent. */
const lifetimeSeconds = 7 * 24 * 60 * 60;

/** Whether an Invitation can still be answered: neither answered nor expired. */
export function isWaiting(invitation: { status: string; expiresAt: Date }): boolean {
  return invitation.status === 'unanswered' && invitation.expiresAt > currentInstant();
}

/** The same, as a condition of a query. */
export function waitingInvitations(): SQL | undefined {
  return and(eq(invitations.status, 'unanswered'), gt(invitations.expiresAt, currentInstant()));
}

/** What `invitations.token_hash` holds for a token. */
export function hashOf(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * A new link, which restarts the 7 days and leaves an older link without an
 * Invitation. Save `saved` on the Invitation, and send `token` through
 * `saveAndSend`.
 */
export function newLink(userId: string): {
  token: string;
  saved: { tokenHash: string; sentBy: string; expiresAt: Date; emailFailed: boolean };
} {
  const token = randomBytes(32).toString('base64url');
  const saved = {
    tokenHash: hashOf(token),
    sentBy: userId,
    expiresAt: secondsFromNow(lifetimeSeconds),
    // Until the email has left.
    emailFailed: true,
  };
  return { token, saved };
}

/** What an Invitation email is made of. */
export interface Letter {
  to: string;
  token: string;
  groupName: string;
  inviter: string;
}

/** A change that ends in an email: what is left to send. */
export interface Saved {
  outcome: 'saved';
  letter: Letter;
}

function isSaved(result: { outcome: string }): result is Saved {
  return result.outcome === 'saved';
}

/**
 * Sends the link of a saved Invitation. It stays marked as not sent until its
 * email has left, so it never claims more if the server stops in between.
 */
async function send({ to, token, groupName, inviter }: Letter): Promise<'sent' | 'email-not-sent'> {
  const link = new URL(`/invitations/${token}`, readSettings().authUrl).href;
  if (!(await emailLeft(sendInvitationEmail({ to, link, groupName, inviter })))) {
    return 'email-not-sent';
  }
  // By the hash: a resend in the meantime has another link, with its own email.
  await database
    .update(invitations)
    .set({ emailFailed: false })
    .where(eq(invitations.tokenHash, hashOf(token)));
  return 'sent';
}

/** What became of the email: it left, it failed, or a limit refused it. */
export type SendOutcome =
  | Awaited<ReturnType<typeof send>>
  | Extract<Awaited<ReturnType<typeof countAttempt>>, string>;

/**
 * Saves a change that ends in an email, and sends it, if the sender and the
 * address are within their limits. It is counted before anything changes, so that
 * a refusal leaves the list as it was, and taken back if there is nothing to send.
 * A failed email stays counted.
 */
export async function saveAndSend<Unsent extends { outcome: string }>(
  { userId, to }: { userId: string; to: string },
  save: () => Promise<Saved | Unsent>,
): Promise<Unsent | { outcome: SendOutcome }> {
  const attempt = await countAttempt(
    { limit: 'invitationEmailsFromUser', of: [userId] },
    { limit: 'invitationEmailsToAddress', of: [to] },
  );
  if (typeof attempt === 'string') {
    return { outcome: attempt };
  }
  const result = await save();
  if (isSaved(result)) {
    return { outcome: await send(result.letter) };
  }
  await attempt.takeBack();
  return result;
}
