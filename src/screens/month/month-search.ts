// The month on screen lives in the address, as `?month=2026-11`. Without it, it
// is the Current Period.
import { monthOfAddress } from '../../calendar/months.ts';

interface MonthSearch {
  month?: string;
}

/** For the `validateSearch` of a route whose screen shows one month. */
export function validateMonthSearch(search: Record<string, unknown>): MonthSearch {
  const { month } = search;
  return typeof month === 'string' && monthOfAddress(month) !== null ? { month } : {};
}

/** For the `search` of a link to such a screen: the month stays the same. */
export function keepMonth(previous: MonthSearch): MonthSearch {
  return { month: previous.month };
}
