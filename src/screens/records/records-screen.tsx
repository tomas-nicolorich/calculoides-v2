// The frame of a page that lists records: the header with its month, the notices,
// and a card with the filters above the list.
import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { NoAccess } from '../groups/no-access.tsx';
import { ArchivedNotice } from '../month/archived-notice.tsx';
import { useMonth } from '../month/use-month.ts';
import { Card } from '../ui/card.tsx';
import { LoadError } from '../ui/load-error.tsx';
import { dateLimits } from './record-date.ts';
import { RecordFilters } from './record-filters.tsx';
import { FiltersButton, RecordsHeader } from './records-header.tsx';
import { useRecordSearch } from './use-record-search.ts';

// The extra room below, on phones, keeps the round add button off the last row.
const pageClass = 'p-4 pb-20 md:p-8 mx-auto space-y-8';

/** The month on screen, and what its address filters. */
export function useRecordsView(groupId: string) {
  const month = useMonth(groupId);
  const records = useRecordSearch();
  return { ...month, records };
}

type View = ReturnType<typeof useRecordsView>;

export function RecordsScreen({
  groupId,
  view: { group, month, isArchived, select, records },
  title,
  subtitle,
  hasDates = false,
  width = 'max-w-7xl',
  actions,
  children,
}: {
  groupId: string;
  view: View;
  title: string;
  subtitle: string;
  /** The list can be filtered between two dates. */
  hasDates?: boolean;
  width?: string;
  /** The page's own buttons, after "Filters". */
  actions?: ReactNode;
  /** The list, inside the card. */
  children: ReactNode;
}): ReactElement {
  // Open from the start for a link that filters, like "See expenses".
  const [filtersOpen, setFiltersOpen] = useState(() => records.active > 0);

  if (group.data === null) {
    return (
      <div className={`${pageClass} ${width}`}>
        <NoAccess />
      </div>
    );
  }

  return (
    <div className={`${pageClass} ${width}`}>
      <RecordsHeader
        title={title}
        subtitle={subtitle}
        groupId={groupId}
        months={group.data?.months.map((kept) => kept.month)}
        month={month}
        isDated={records.isDated}
        onSelectMonth={select}
      >
        <FiltersButton
          open={filtersOpen}
          active={records.active}
          onClick={() => {
            setFiltersOpen((before) => !before);
          }}
        />
        {actions}
      </RecordsHeader>
      {group.isError && (
        <LoadError
          message="Couldn't load this Group."
          stale={group.data !== undefined}
          onRetry={() => void group.refetch()}
        />
      )}
      {isArchived && <ArchivedNotice />}
      <Card className="space-y-3">
        {filtersOpen && (
          <RecordFilters
            groupId={groupId}
            month={records.isDated ? null : month}
            filters={records.filters}
            dates={hasDates ? dateLimits(group.data?.months) : undefined}
            onChange={records.filter}
            onClear={records.clear}
          />
        )}
        {children}
      </Card>
    </div>
  );
}

/** A list's load: its skeleton, then what it holds. A failed load has its Retry. */
export function RecordsLoad<Data>({
  query: { data, isError, refetch },
  message,
  skeleton,
  children,
}: {
  query: { data: Data | null | undefined; isError: boolean; refetch: () => unknown };
  /** What to say when the first load fails. */
  message: string;
  skeleton: ReactNode;
  children: (data: Data) => ReactNode;
}): ReactElement {
  const loaded = data !== null && data !== undefined;
  return (
    <>
      {isError && <LoadError message={message} stale={loaded} onRetry={() => void refetch()} />}
      {!loaded && !isError && skeleton}
      {loaded && children(data)}
    </>
  );
}
