// One month of a Group, to look back at. Nothing on it changes a record.
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, Navigate } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { monthAndYear, monthOfAddress } from '../../calendar/months.ts';
import { groupQuery } from '../groups/queries.ts';
import { keepMonth } from '../month/month-search.ts';
import { fullMonthQuery } from '../month/queries.ts';
import { Card } from '../ui/card.tsx';
import { QueryLoad } from '../ui/query-load.tsx';
import { ReloadButton } from '../ui/reload-button.tsx';
import { Skeleton } from '../ui/skeleton.tsx';
import { MonthFigures } from './month-figures.tsx';
import { MonthRecords } from './month-records.tsx';
import { MonthStatus } from './month-status.tsx';

const pageClass = 'p-4 md:p-8 max-w-7xl mx-auto space-y-6';

function MonthSkeleton(): ReactElement {
  return (
    <div className="space-y-6" data-testid="month-page-skeleton">
      <Card>
        <Skeleton className="h-16 w-full" />
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <Skeleton className="h-32 w-full" />
        </Card>
        <Card>
          <Skeleton className="h-32 w-full" />
        </Card>
      </div>
    </div>
  );
}

function BackToHistory({ groupId }: { groupId: string }): ReactElement {
  return (
    <Link
      to="/history/$groupId"
      params={{ groupId }}
      search={keepMonth}
      className="inline-flex h-8 items-center gap-2 rounded-md px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-balance dark:text-slate-200 dark:hover:bg-slate-800/50"
    >
      <ArrowLeft size={16} aria-hidden="true" />
      History
    </Link>
  );
}

function ToHistory({ groupId }: { groupId: string }): ReactElement {
  return <Navigate to="/history/$groupId" params={{ groupId }} search={keepMonth} replace />;
}

function Month({ groupId, month }: { groupId: string; month: string }): ReactElement {
  const page = useQuery(fullMonthQuery(groupId, month));

  // A month the Group doesn't have. The list says so when it is the Group that
  // the User doesn't have.
  if (page.data === null) {
    return <ToHistory groupId={groupId} />;
  }

  return (
    <div className={pageClass}>
      <BackToHistory groupId={groupId} />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {monthAndYear(month)}
          </h1>
          <div className="mt-2 flex h-5 items-center">
            {page.data !== undefined && (
              <MonthStatus
                {...page.data}
                hasRecords={page.data.expenses.length + page.data.transfers.length > 0}
              />
            )}
          </div>
        </div>
        <ReloadButton queryKey={groupQuery(groupId).queryKey} />
      </header>
      <QueryLoad query={page} message="Couldn't load this month." skeleton={<MonthSkeleton />}>
        {(data) => (
          <>
            <MonthFigures groupId={groupId} data={data} />
            <MonthRecords month={month} data={data} />
          </>
        )}
      </QueryLoad>
    </div>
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
