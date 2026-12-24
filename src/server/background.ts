// Work that an answer must not wait for, such as an email whose sending would
// show whether an address has an account.
import { waitUntil } from '@vercel/functions';
import { logFailure } from './errors.ts';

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
