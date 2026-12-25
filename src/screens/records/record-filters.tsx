// The filters of a list of records: a Member and a category, and for Expenses
// two dates.
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { DateField } from '../ui/date-field.tsx';
import { LoadError } from '../ui/load-error.tsx';
import { recordChoicesQuery } from './queries.ts';
import { ChoiceFilter, FiltersSkeleton } from './record-fields.tsx';
import type { RecordFilters as Filters } from './record-search.ts';

export function RecordFilters({
  groupId,
  month,
  filters,
  dates,
  onChange,
  onClear,
}: {
  groupId: string;
  /** Whose Members and categories are offered, or `null` for all of the Group. */
  month: string | null;
  filters: Filters;
  /** The first and the last day that can be asked for. Left out: no date filters. */
  dates?: { min: string | undefined; max: string };
  onChange: (changed: Partial<Filters>) => void;
  onClear: () => void;
}): ReactElement {
  const { data: choices, isError, refetch } = useQuery(recordChoicesQuery(groupId, month));
  const active = Object.values(filters).some((value) => value !== null);

  return (
    <div className="space-y-2">
      {isError && (
        <LoadError
          message="Couldn't load the filters."
          stale={choices !== undefined}
          onRetry={() => void refetch()}
        />
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {/* Without the choices a filter would read "All", whatever is filtered. */}
        {choices === undefined && !isError && <FiltersSkeleton />}
        {choices !== undefined && choices !== null && (
          <>
            <ChoiceFilter
              id="filter-member"
              label="Member"
              all="All members"
              value={filters.memberId}
              choices={choices.members}
              onChange={(memberId) => {
                onChange({ memberId });
              }}
            />
            <ChoiceFilter
              id="filter-category"
              label="Category"
              all="All categories"
              value={filters.categoryId}
              choices={choices.categories}
              onChange={(categoryId) => {
                onChange({ categoryId });
              }}
            />
          </>
        )}
        {dates !== undefined && (
          <>
            <DateField
              id="filter-from"
              label="From"
              value={filters.from ?? ''}
              placeholder="Any date"
              {...dates}
              onChange={(from) => {
                onChange({ from });
              }}
            />
            <DateField
              id="filter-to"
              label="To"
              value={filters.to ?? ''}
              placeholder="Any date"
              {...dates}
              onChange={(to) => {
                onChange({ to });
              }}
            />
          </>
        )}
      </div>
      {active && (
        <div className="flex justify-end">
          <ClearFilters onClick={onClear} />
        </div>
      )}
    </div>
  );
}

export function ClearFilters({ onClick }: { onClick: () => void }): ReactElement {
  return (
    <Button
      variant="ghost"
      size="sm"
      leadingIcon={<X size={14} aria-hidden="true" />}
      onClick={onClick}
    >
      Clear filters
    </Button>
  );
}
