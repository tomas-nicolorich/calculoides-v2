// Limits on how often the same thing may be tried. The counts are in Postgres,
// because several copies of the app can be running.
import { createHash } from 'node:crypto';
import { and, eq, gt, inArray, lte, sql } from 'drizzle-orm';
import { currentInstant, secondsFromNow } from '../calendar/today.ts';
import { database } from '../database/database.ts';
import { attempts } from '../database/schema.ts';

const MINUTE = 60;
const HOUR = 60 * MINUTE;

/** Every limit: how many attempts count at once, and for how long each one does. */
const limits = {
  wrongPasswordsForEmailFromAddress: { most: 10, seconds: 15 * MINUTE },
  wrongPasswordsFromAddress: { most: 50, seconds: 15 * MINUTE },
  signupsFromAddress: { most: 10, seconds: HOUR },
  confirmationsToEmail: { most: 5, seconds: HOUR },
  // A count apart from the one above, which "Try again" refuses by: a login of
  // an unconfirmed email would otherwise show in how many are left.
  confirmationsAfterLoginToEmail: { most: 5, seconds: HOUR },
  resetsToEmail: { most: 5, seconds: HOUR },
  invitationEmailsFromUser: { most: 20, seconds: HOUR },
  invitationEmailsToAddress: { most: 5, seconds: HOUR },
  wrongCurrentPasswordsFromUser: { most: 10, seconds: 15 * MINUTE },
  emailChangesByUser: { most: 5, seconds: HOUR },
  emailChangesToAddress: { most: 5, seconds: HOUR },
};

/** One count: a limit, and the email or network address it is counted for. */
export interface Count {
  limit: keyof typeof limits;
  of: string[];
}

/** An attempt above a limit, and how long the screen says to wait. */
export type TooMany = 'too-many-for-minutes' | 'too-many-for-an-hour';

interface Attempt {
  /** For an attempt that turns out not to count. */
  takeBack: () => Promise<void>;
}

/**
 * Vercel sets this header itself and overwrites what a visitor sends:
 * https://vercel.com/docs/headers/request-headers#x-vercel-forwarded-for
 * Where it is missing (a developer's machine, tests, or a host that isn't
 * Vercel), every visitor counts as the same one, so the limits are never off.
 */
export function visitorAddress(headers: Headers): string {
  return headers.get('x-vercel-forwarded-for') ?? '';
}

/** A hash, so that whatever was typed as an email is never stored, however long it is. */
function keyOf({ limit, of }: Count): string {
  return createHash('sha256')
    .update(JSON.stringify([limit, ...of]))
    .digest('hex');
}

/**
 * Counts an attempt, unless one of its counts is full: then nothing is counted
 * and it is refused. It counts before the attempt is made, so that attempts
 * arriving at the same time can't all get through.
 */
export async function countAttempt(...counts: Count[]): Promise<Attempt | TooMany> {
  await database.delete(attempts).where(lte(attempts.expiresAt, currentInstant()));
  // Always locked in the same order, so that two attempts can't wait for each other.
  const sorted = counts
    .map((count) => ({ key: keyOf(count), limit: limits[count.limit] }))
    .toSorted((a, b) => a.key.localeCompare(b.key));

  return database.transaction(async (transaction) => {
    // Every count is looked at even after a full one, so that the hash order of
    // an email can't make its refusal quicker than another's.
    let refusal: TooMany | null = null;
    for (const {
      key,
      limit: { most, seconds },
    } of sorted) {
      // Nobody else can count this key until the transaction ends.
      // oxlint-disable-next-line eslint/no-await-in-loop -- one lock after another, in order
      await transaction.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
      // oxlint-disable-next-line eslint/no-await-in-loop -- counted under the lock just taken
      const used = await transaction.$count(
        attempts,
        and(eq(attempts.key, key), gt(attempts.expiresAt, currentInstant())),
      );
      if (used >= most) {
        refusal = seconds >= HOUR ? 'too-many-for-an-hour' : 'too-many-for-minutes';
      }
    }
    if (refusal !== null) {
      return refusal;
    }
    const added = await transaction
      .insert(attempts)
      .values(sorted.map(({ key, limit }) => ({ key, expiresAt: secondsFromNow(limit.seconds) })))
      .returning({ id: attempts.id });
    const ids = added.map((row) => row.id);
    return {
      takeBack: async () => {
        await database.delete(attempts).where(inArray(attempts.id, ids));
      },
    };
  });
}

/** Forgets every attempt behind one count. */
export async function clearAttempts(count: Count): Promise<void> {
  await database.delete(attempts).where(eq(attempts.key, keyOf(count)));
}
