import type { ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import { Lock } from 'lucide-react';
import { monthAndYear, monthInAddress } from '../../calendar/months.ts';
import { buttonClass } from '../ui/button.tsx';
import { keepMonth } from './month-search.ts';

/** Above an archived month, on every screen that shows one, with the way to its History page. */
export function ArchivedNotice({
  groupId,
  month,
}: {
  groupId: string;
  month: string;
}): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
      <p className="flex min-w-0 items-center gap-2">
        <Lock size={16} aria-hidden="true" className="flex-none" />
        {monthAndYear(month)} is archived, so nothing in it can change.
      </p>
      <Link
        to="/history/$groupId/$month"
        params={{ groupId, month: monthInAddress(month) }}
        search={keepMonth}
        className={buttonClass({ variant: 'outline', size: 'sm' })}
      >
        See in History
      </Link>
    </div>
  );
}
