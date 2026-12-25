// How long an answer takes must not show whether an address has an account. So
// no answer waits for work that would show it, such as an email, and an answer
// that has to wait for some is held until the work no longer shows.
import { setTimeout as sleep } from 'node:timers/promises';
import { waitUntil } from '@vercel/functions';
import { logFailure } from './errors.ts';

/** Better Auth holds the answer for a confirmation email at least this long. */
const SOONEST_ANSWER_MS = 500;

/** Waits for the work, and at least that long. */
export async function heldAnswer<Result>(work: Promise<Result>): Promise<Result> {
  const [result] = await Promise.all([work, sleep(SOONEST_ANSWER_MS)]);
  return result;
}

/** Nothing else would hear of a failure. */
async function logged(work: Promise<unknown>): Promise<void> {
  try {
    await work;
  } catch (error) {
    logFailure('Work after an answer failed.', error);
  }
}

/** Vercel keeps the function alive until the work ends. Elsewhere it just runs. */
export function inBackground(work: Promise<unknown>): void {
  waitUntil(logged(work));
}
