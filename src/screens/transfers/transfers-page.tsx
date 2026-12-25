import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { monthAndYear } from '../../calendar/months.ts';
import { DeleteAll } from '../records/delete-all.tsx';
import { EmptyList, ListSummary, PhoneHint, RecordRowsSkeleton } from '../records/record-list.tsx';
import { RecordsScreen, useRecordsView } from '../records/records-screen.tsx';
import { Pagination } from '../ui/pagination.tsx';
import { QueryLoad } from '../ui/query-load.tsx';
import { monthTransfersQuery, transfersQuery, type TransferPage } from './queries.ts';
import { useTransferDetails } from './transfer-details.tsx';
import { TransferRows } from './transfer-rows.tsx';

/** In place of the rows. */
function Empty({
  month,
  isArchived,
  isFiltered,
  onClear,
}: {
  month: string;
  isArchived: boolean;
  isFiltered: boolean;
  onClear: () => void;
}): ReactElement {
  if (isFiltered) {
    return <EmptyList message="Nothing matches these filters" onClear={onClear} />;
  }
  return (
    <EmptyList message={`No transfers in ${monthAndYear(month)}.`}>
      {!isArchived && (
        <p className="text-sm text-slate-400">To record one, open a category on the dashboard.</p>
      )}
    </EmptyList>
  );
}

function Results({
  groupId,
  view: { month, isArchived, records },
  found,
}: {
  groupId: string;
  view: ReturnType<typeof useRecordsView>;
  found: TransferPage;
}): ReactElement {
  const details = useTransferDetails(groupId);
  return (
    <>
      {found.count === 0 ? (
        <Empty
          month={month}
          isArchived={isArchived}
          isFiltered={records.active > 0}
          onClear={records.clear}
        />
      ) : (
        <div className="space-y-3">
          <ListSummary
            shown={found.transfers.length}
            count={found.count}
            one="transfer"
            many="transfers"
          />
          <PhoneHint>Tap a transfer to see its details.</PhoneHint>
          <TransferRows
            transfers={found.transfers}
            actions={{ onOpen: details.show, onDelete: details.remove }}
          />
          <Pagination
            page={found.page}
            pageSize={found.pageSize}
            total={found.count}
            onPage={records.turn}
          />
        </div>
      )}
      {/* Outside the list, so that it stays while its Transfer leaves it. */}
      {details.dialog}
    </>
  );
}

function Transfers({
  groupId,
  view,
}: {
  groupId: string;
  view: ReturnType<typeof useRecordsView>;
}): ReactElement {
  const { group, month, records } = view;
  const query = useQuery(
    transfersQuery(groupId, { month, ...records.filters, page: records.page }),
  );
  const total = useQuery(monthTransfersQuery(groupId, month));

  return (
    <RecordsScreen
      groupId={groupId}
      view={view}
      title="Budget Transfers"
      subtitle={`History of transfers for ${group.data?.name ?? 'this group'}`}
      width="max-w-4xl"
      filtersApart
      actions={<DeleteAll groupId={groupId} view={view} records="transfers" total={total} />}
    >
      <QueryLoad
        query={query}
        message="Couldn't load the Transfers."
        skeleton={<RecordRowsSkeleton testId="transfers-skeleton" />}
      >
        {(found) => <Results groupId={groupId} view={view} found={found} />}
      </QueryLoad>
    </RecordsScreen>
  );
}

/** The Transfers of one month. */
export function TransfersPage({ groupId }: { groupId: string }): ReactElement {
  const view = useRecordsView(groupId, { hasDates: false });
  // The key drops what was opened for one month when another comes up.
  return <Transfers key={`${groupId}:${view.month}`} groupId={groupId} view={view} />;
}
