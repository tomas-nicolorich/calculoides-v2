// Why the import or the comparison stopped, as one line that is safe to print.
import { DrizzleQueryError } from 'drizzle-orm';

/** A failed connection can have a code and no message. */
export function reason(error: unknown): string {
  // Drizzle's own message is the query and its values, password hashes among them,
  // so only what Postgres said goes on.
  if (error instanceof DrizzleQueryError) {
    return reason(error.cause ?? 'No reason given.');
  }
  if (!(error instanceof Error)) {
    return String(error);
  }
  return error.message || ('code' in error ? String(error.code) : error.name);
}
