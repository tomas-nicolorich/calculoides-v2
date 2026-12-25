// Stands in for Vercel, which the app tells about the work that an answer
// doesn't wait for, so that the function stays alive until the work ends.
import { emailsTo } from './outbox.ts';

const pending: Promise<unknown>[] = [];

// Where `@vercel/functions` looks for it.
Reflect.set(globalThis, Symbol.for('@vercel/request-context'), {
  get: () => ({
    waitUntil: (work: Promise<unknown>) => {
      pending.push(work);
    },
  }),
});

/** Waits for the work handed to Vercel so far. */
export async function backgroundWork(): Promise<void> {
  await Promise.all(pending.splice(0));
}

/** The emails an address has had, once the work that sends them is done. */
export async function emailsOnceSent(outbox: string, address: string): Promise<string[]> {
  await backgroundWork();
  return emailsTo(outbox, address);
}
