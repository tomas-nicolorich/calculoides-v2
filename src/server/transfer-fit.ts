// Whether the month of a new Transfer's date can take it.
import { categoryFigures } from '../calculations/period.ts';
import { monthOf } from '../calendar/months.ts';
import type { Transaction } from '../database/database.ts';
import { readMonth } from '../periods/read.ts';
import { may, type Actor } from '../permissions/permissions.ts';

interface Wanted {
  groupId: string;
  categoryId: string;
  giverId: string;
  receiverId: string;
  amountCents: number;
  date: string;
}

/** Why it can't. */
type Unfit =
  /** It doesn't count the giver or the receiver. */
  | { outcome: 'not-counted' }
  /** It doesn't have the category. */
  | { outcome: 'no-category' }
  /** One of the two has left the Group, and only the Owner records in their name. */
  | { outcome: 'former-member' }
  /** The giver has less than this to give in the category. */
  | { outcome: 'over-quota'; availableCents: number };

/**
 * The write holds the month, so no other Transfer can be recorded in it between
 * counting what the giver has and writing this one.
 */
export async function unfit(
  transaction: Transaction,
  actor: Actor,
  { groupId, categoryId, giverId, receiverId, amountCents, date }: Wanted,
): Promise<Unfit | null> {
  const month = await readMonth(transaction, groupId, monthOf(date));
  const category = month?.categories.find((kept) => kept.id === categoryId);
  if (month === null || category === undefined) {
    return { outcome: 'no-category' };
  }
  const named = month.members.filter(({ id }) => id === giverId || id === receiverId);
  if (named.length < 2) {
    return { outcome: 'not-counted' };
  }
  if (named.some((member) => member.isFormer) && !may(actor, 'record-for-former-member')) {
    return { outcome: 'former-member' };
  }
  const available = categoryFigures(category, month).quotas.get(giverId) ?? 0;
  return amountCents > available
    ? { outcome: 'over-quota', availableCents: Math.max(available, 0) }
    : null;
}
