// What a month's page starts with: the month, where it stands and its buttons.
import type { ReactElement, ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { monthAndYear } from '../../calendar/months.ts';
import { groupQuery } from '../groups/queries.ts';
import { keepMonth } from '../month/month-search.ts';
import type { FullMonth } from '../month/queries.ts';
import { ReloadButton } from '../ui/reload-button.tsx';
import { MonthStatus } from './month-status.tsx';

export function BackToHistory({ groupId }: { groupId: string }): ReactElement {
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

export function MonthHeader({
  groupId,
  month,
  data,
  children,
}: {
  groupId: string;
  month: string;
  /** Not there until the month is loaded. */
  data: FullMonth | undefined;
  /** The page's buttons, after Reload. */
  children: ReactNode;
}): ReactElement {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
          {monthAndYear(month)}
        </h1>
        <div className="mt-2 flex h-5 items-center">
          {data !== undefined && (
            <MonthStatus {...data} hasRecords={data.expenses.length + data.transfers.length > 0} />
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ReloadButton queryKey={groupQuery(groupId).queryKey} />
        {children}
      </div>
    </header>
  );
}
