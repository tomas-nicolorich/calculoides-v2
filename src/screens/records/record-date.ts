// The date rules every record follows: none after today in Madrid, and none
// before the Group's first month (see `dateLimits`).
import { lastDayOf, monthOf } from '../../calendar/months.ts';
import { today } from '../../calendar/today.ts';

/** The date a new record starts at, with `month` on screen. */
export function startingDate(month: string): string {
  const now = today();
  return month < monthOf(now) ? lastDayOf(month) : now;
}

/**
 * The first and the last day a record of the Group can have. Its months are
 * oldest first, and there is no first day while they are on their way.
 */
export function dateLimits(months: readonly { month: string }[] | undefined): {
  min: string | undefined;
  max: string;
} {
  return { min: months?.[0]?.month, max: today() };
}
