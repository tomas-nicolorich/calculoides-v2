// The browsers that database tests call the app from. Vercel puts a visitor's
// network address in this header.
import { randomUUID } from 'node:crypto';

export function from(address: string): Headers {
  return new Headers({ 'x-vercel-forwarded-for': address });
}

/** Someone at an address of their own, so that no other test uses up their limits. */
export function visitor(): Headers {
  return from(randomUUID());
}
