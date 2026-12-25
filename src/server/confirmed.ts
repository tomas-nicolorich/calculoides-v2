// Whether the User of an email has confirmed it. A signup that nobody confirmed
// holds its email only until someone proves that the inbox is theirs, or signs
// up again.
import { and, eq } from 'drizzle-orm';
import { currentInstant } from '../calendar/today.ts';
import { database } from '../database/database.ts';
import { users } from '../database/schema.ts';

export async function isConfirmed(email: string): Promise<boolean> {
  const confirmed = and(eq(users.email, email), eq(users.emailVerified, true));
  return (await database.$count(users, confirmed)) > 0;
}

/** Confirms the User of one signup, unless another has taken its place. */
export async function confirmSignup(userId: string, email: string): Promise<boolean> {
  const confirmed = await database
    .update(users)
    .set({ emailVerified: true, updatedAt: currentInstant() })
    .where(and(eq(users.id, userId), eq(users.email, email)))
    .returning({ id: users.id });
  return confirmed.length > 0;
}

/**
 * Removes the User of a signup that was never confirmed, so that a new signup or
 * a User who moves to its email takes its place. The User goes rather than
 * changes: a confirmation link names its User, so the earlier links stop
 * working. True when there was one.
 */
export async function removeUnconfirmedSignup(email: string): Promise<boolean> {
  const removed = await database
    .delete(users)
    .where(and(eq(users.email, email), eq(users.emailVerified, false)))
    .returning({ id: users.id });
  return removed.length > 0;
}
