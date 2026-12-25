// What the address of a list of records holds: the month, the filters and the
// page, so that a link can name them.
import { isRealDay } from '../../calendar/months.ts';
import { validateMonthSearch } from '../month/month-search.ts';

interface RecordSearch {
  month?: string;
  /** A Member's ID. */
  member?: string;
  /** A category's ID. */
  category?: string;
  from?: string;
  to?: string;
  /** From 2: without it, it is the first. */
  page?: number;
}

export interface RecordFilters {
  memberId: string | null;
  categoryId: string | null;
  from: string | null;
  to: string | null;
}

const text = (value: unknown) => (typeof value === 'string' && value !== '' ? value : undefined);
const day = (value: unknown) => (typeof value === 'string' && isRealDay(value) ? value : undefined);
const laterPage = (value: unknown) =>
  typeof value === 'number' && Number.isInteger(value) && value > 1 ? value : undefined;

/** For the `validateSearch` of a route that lists records. */
export function validateRecordSearch(search: Record<string, unknown>): RecordSearch {
  const read: RecordSearch = {
    ...validateMonthSearch(search),
    member: text(search.member),
    category: text(search.category),
    from: day(search.from),
    to: day(search.to),
    page: laterPage(search.page),
  };
  return Object.fromEntries(Object.entries(read).filter(([, value]) => value !== undefined));
}

export function filtersOf({ member, category, from, to }: RecordSearch): RecordFilters {
  return {
    memberId: member ?? null,
    categoryId: category ?? null,
    from: from ?? null,
    to: to ?? null,
  };
}
