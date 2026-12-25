// One month of a Group, to look back at. Nothing on it changes a record, and the
// Owner archives it or undoes its Archive from here.
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Navigate } from '@tanstack/react-router';
import { monthOfAddress } from '../../calendar/months.ts';
import { groupQuery } from '../groups/queries.ts';
import { keepMonth } from '../month/month-search.ts';
import { fullMonthQuery } from '../month/queries.ts';
import { cn } from '../ui/cn.ts';
import { QueryLoad } from '../ui/query-load.tsx';
import { MonthFigures } from './month-figures.tsx';
import { BackToHistory, MonthHeader } from './month-header.tsx';
import { MonthRecords } from './month-records.tsx';
import { MonthSkeleton } from './month-skeleton.tsx';
import { useArchiving } from './use-archiving.tsx';
import { usePrinting } from './use-printing.tsx';

const pageClass = 'p-4 md:p-8 max-w-7xl mx-auto space-y-6';

function ToHistory({ groupId }: { groupId: string }): ReactElement {
  return <Navigate to="/history/$groupId" params={{ groupId }} search={keepMonth} replace />;
}

function Month({ groupId, month }: { groupId: string; month: string }): ReactElement {
  const page = useQuery(fullMonthQuery(groupId, month));
  const group = useQuery(groupQuery(groupId));
  const archiving = useArchiving(groupId, month, page.data);
  const printing = usePrinting(month, page.data, group.data?.name);

  // A month the Group doesn't have. The list says so when it is the Group that
  // the User doesn't have.
  if (page.data === null) {
    return <ToHistory groupId={groupId} />;
  }

  return (
    <>
      {/* Paper gets the document instead, once there is one. */}
      <div className={cn(pageClass, printing.document !== null && 'print:hidden')}>
        <BackToHistory groupId={groupId} />
        <MonthHeader groupId={groupId} month={month} data={page.data}>
          {printing.buttons}
          {archiving.button}
        </MonthHeader>
        {archiving.message}
        <QueryLoad query={page} message="Couldn't load this month." skeleton={<MonthSkeleton />}>
          {(data) => (
            <>
              <MonthFigures groupId={groupId} data={data} />
              <MonthRecords month={month} data={data} />
            </>
          )}
        </QueryLoad>
        {archiving.dialog}
      </div>
      {printing.document}
    </>
  );
}

/** `address` is the month as the page's address names it, like `2026-03`. */
export function MonthPage({
  groupId,
  address,
}: {
  groupId: string;
  address: string;
}): ReactElement {
  const month = monthOfAddress(address);
  if (month === null) {
    return <ToHistory groupId={groupId} />;
  }
  // The key drops what was opened for one month when another comes up.
  return <Month key={`${groupId}:${month}`} groupId={groupId} month={month} />;
}
