// The rules of a form with a row for each Member, as the incomes and a Savings
// Goal's Contributions have.
import type { Member } from './month/queries.ts';

/** A Member changes their own row, and the Owner anyone's. */
export function mayChangeRow({ isSelf }: Member, isOwner: boolean): boolean {
  return isOwner || isSelf;
}

/** A row that was typed in stays a field, so that it can still be copied. */
export function isRowField(
  member: Member,
  { isOwner, isTyped }: { isOwner: boolean; isTyped: boolean },
): boolean {
  return isTyped || mayChangeRow(member, isOwner);
}

/** What to say about the rows whose text is no amount, or `null` when all can be saved. */
export function wrongRows(what: 'income' | 'amount', names: readonly string[]): string | null {
  return names.length > 0 ? `Enter a valid non-negative ${what} for ${names.join(', ')}.` : null;
}
