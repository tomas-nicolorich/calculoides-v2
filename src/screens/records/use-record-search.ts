// The filters and the page of a list of records, which live in its address.
import { useNavigate, useSearch } from '@tanstack/react-router';
import { filtersOf, validateRecordSearch, type RecordFilters } from './record-search.ts';

export function useRecordSearch() {
  const search = useSearch({ strict: false, select: validateRecordSearch });
  const navigate = useNavigate();
  const filters = filtersOf(search);

  /** Changing what is filtered goes back to the first page. */
  function filter(changed: Partial<RecordFilters>): void {
    const next = { ...filters, ...changed };
    void navigate({
      to: '.',
      search: validateRecordSearch({
        month: search.month,
        member: next.memberId,
        category: next.categoryId,
        from: next.from,
        to: next.to,
      }),
    });
  }

  return {
    filters,
    /** How many filters are on. */
    active: Object.values(filters).filter((value) => value !== null).length,
    /** A date is on, so the month no longer decides what is listed. */
    isDated: filters.from !== null || filters.to !== null,
    page: search.page ?? 1,
    filter,
    clear: () => {
      filter({ memberId: null, categoryId: null, from: null, to: null });
    },
    turn: (page: number) => {
      void navigate({ to: '.', search: validateRecordSearch({ ...search, page }) });
    },
  };
}
