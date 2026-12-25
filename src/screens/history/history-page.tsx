// Every month of a Group, the current one first, each with a link to its page.
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { monthAndYear, monthInAddress } from '../../calendar/months.ts';
import { formatMoney } from '../../money/money.ts';
import { groupQuery } from '../groups/queries.ts';
import { NoAccess } from '../groups/no-access.tsx';
import { keepMonth } from '../month/month-search.ts';
import { Card } from '../ui/card.tsx';
import { QueryLoad } from '../ui/query-load.tsx';
import { ReloadButton } from '../ui/reload-button.tsx';
import { Skeleton } from '../ui/skeleton.tsx';
import { MonthStatus } from './month-status.tsx';
import { historyQuery, type HistoryMonth } from './queries.ts';

const pageClass = 'p-4 md:p-8 max-w-7xl mx-auto space-y-8';

function MonthRow({ groupId, month }: { groupId: string; month: HistoryMonth }): ReactElement {
  return (
    <li className="border-b border-slate-100 last:border-b-0 dark:border-slate-800">
      <Link
        to="/history/$groupId/$month"
        params={{ groupId, month: monthInAddress(month.month) }}
        search={keepMonth}
        className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-balance md:px-6 dark:hover:bg-slate-800/40"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-slate-900 dark:text-white">
            {monthAndYear(month.month)}
          </span>
          <span className="mt-0.5 block font-mono text-xs text-slate-500 tnum dark:text-slate-400">
            {formatMoney(month.spentCents)} of {formatMoney(month.budgetCents)}
          </span>
        </span>
        <MonthStatus {...month} />
        <ChevronRight size={18} aria-hidden="true" className="flex-none text-slate-400" />
      </Link>
    </li>
  );
}

function ListSkeleton(): ReactElement {
  return (
    <Card className="space-y-4" data-testid="history-skeleton">
      {['first', 'second', 'third'].map((row) => (
        <div key={row} className="space-y-2">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-48" />
        </div>
      ))}
    </Card>
  );
}

export function HistoryPage({ groupId }: { groupId: string }): ReactElement {
  const history = useQuery(historyQuery(groupId));

  if (history.data === null) {
    return (
      <div className={pageClass}>
        <NoAccess />
      </div>
    );
  }

  return (
    <div className={pageClass}>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            History
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Every month of this Group
          </p>
        </div>
        <ReloadButton queryKey={groupQuery(groupId).queryKey} />
      </header>
      <QueryLoad query={history} message="Couldn't load the History." skeleton={<ListSkeleton />}>
        {(months) => (
          <Card className="overflow-hidden p-0">
            <ul aria-label="Months">
              {months.map((month) => (
                <MonthRow key={month.month} groupId={groupId} month={month} />
              ))}
            </ul>
          </Card>
        )}
      </QueryLoad>
    </div>
  );
}
