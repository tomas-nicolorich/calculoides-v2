// How lists of records are cut into pages.
import { roundedUpQuotient } from '../money/money.ts';

export const recordsPerPage = 25;

/**
 * The page to show for the one asked for: from 1, and the last one for a number
 * past it, as after deleting the only record of a later page.
 */
export function pageOf(asked: number, count: number): number {
  const last = Math.max(1, roundedUpQuotient(count, recordsPerPage));
  return Number.isInteger(asked) ? Math.min(Math.max(asked, 1), last) : 1;
}
