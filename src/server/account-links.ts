// The emailed links that can take an account over: a reset link, and a link for
// a new email. A change of password or email makes every earlier one useless.
import { createHash } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { currentInstant, secondsFromNow } from '../calendar/today.ts';
import { database, lockDatabase } from '../database/database.ts';
import { users, verifications } from '../database/schema.ts';

/**
 * Runs `work` while nothing else changes this User's password or email, or
 * makes or uses one of their links. So a link used while the password or email
 * changes is either used up first or already useless. Never call it from inside
 * `work`, which would wait for itself.
 */
export function holdingAccount<Result>(userId: string, work: () => Promise<Result>) {
  return lockDatabase.transaction(async (transaction): Promise<Result> => {
    const key = `account:${userId}`;
    await transaction.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
    return work();
  });
}

/** Call it after every change of password or email, while holding the account. */
export async function endLinks(userId: string): Promise<void> {
  // Better Auth keeps its reset links in this table, with the User as the value.
  await database.delete(verifications).where(eq(verifications.value, userId));
  // So that `resetLinkStillGood` turns down a link that is still being made.
  await database.update(users).set({ updatedAt: currentInstant() }).where(eq(users.id, userId));
}

/**
 * What a reset changes besides the password: opening its link proved access to
 * the inbox, so the email is confirmed.
 */
export async function afterReset(userId: string): Promise<void> {
  await database.update(users).set({ emailVerified: true }).where(eq(users.id, userId));
  await endLinks(userId);
}

/**
 * Whether a reset link that has just been made may be sent. `user` is as it was
 * when the link was asked for. A link that was made after a change of password
 * or email, for a request from before it, is removed here.
 */
export function resetLinkStillGood(
  user: { id: string; updatedAt: Date },
  token: string,
): Promise<boolean> {
  return holdingAccount(user.id, async () => {
    const [now] = await database
      .select({ updatedAt: users.updatedAt })
      .from(users)
      .where(eq(users.id, user.id));
    if (now?.updatedAt.getTime() === user.updatedAt.getTime()) {
      return true;
    }
    await database
      .delete(verifications)
      .where(eq(verifications.identifier, `reset-password:${token}`));
    return false;
  });
}

/** The row that keeps one link for a new email usable. */
function emailChange(token: string): string {
  return `email-change:${createHash('sha256').update(token).digest('hex')}`;
}

/**
 * A link for a new email is signed and not stored, so on its own nothing could
 * end it. It works only while the row saved here is there.
 */
export async function saveEmailChange(
  userId: string,
  token: string,
  seconds: number,
): Promise<void> {
  await database
    .insert(verifications)
    .values({ identifier: emailChange(token), value: userId, expiresAt: secondsFromNow(seconds) });
}

/**
 * Whose change of email waits for this link, if any does. It says nothing about
 * the link's age, which its signature holds and Better Auth checks.
 */
export async function userWaitingFor(token: string): Promise<string | null> {
  const [waiting] = await database
    .select({ userId: verifications.value })
    .from(verifications)
    .where(eq(verifications.identifier, emailChange(token)));
  return waiting?.userId ?? null;
}
