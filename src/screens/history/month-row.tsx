// One month in the History list, with a link to its page.
import type { ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { monthAndYear, monthInAddress } from '../../calendar/months.ts';
import { formatMoney } from '../../money/money.ts';
import { keepMonth } from '../month/month-search.ts';
import { standing } from '../standing.ts';
import { Avatar } from '../ui/avatar.tsx';
import { MonthStatus } from './month-status.tsx';
import type { HistoryMonth } from './queries.ts';

/**
 * An archived month's Settlements, on desktop. Other months keep the room, so
 * that the badges line up.
 */
function RowSettlements({
  settlements,
}: {
  settlements: HistoryMonth['settlements'];
}): ReactElement {
  return (
    <span className="hidden min-w-0 flex-1 flex-wrap items-center gap-x-6 gap-y-2 md:flex">
      {settlements?.map(({ memberId, name, colorIndex, cents }) => {
        const { text, color } = standing(cents);
        return (
          <span key={memberId} className="flex items-center gap-2 text-sm whitespace-nowrap">
            <Avatar size="xs" name={name} colorIndex={colorIndex} />
            <span className="sr-only">{name}: </span>
            <span>
              <span className="font-mono font-semibold text-slate-900 tnum dark:text-white">
                {formatMoney(Math.abs(cents))}
              </span>{' '}
              <span className={`text-xs font-medium ${color}`}>{text}</span>
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function MonthRow({
  groupId,
  month,
}: {
  groupId: string;
  month: HistoryMonth;
}): ReactElement {
  return (
    <li className="border-b border-slate-100 last:border-b-0 dark:border-slate-800">
      <Link
        to="/history/$groupId/$month"
        params={{ groupId, month: monthInAddress(month.month) }}
        search={keepMonth}
        className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-balance md:px-6 dark:hover:bg-slate-800/40"
      >
        <span className="min-w-0 flex-1 md:w-48 md:flex-none">
          <span className="block font-medium text-slate-900 dark:text-white">
            {monthAndYear(month.month)}
          </span>
          <span className="mt-0.5 block font-mono text-xs text-slate-500 tnum dark:text-slate-400">
            {formatMoney(month.spentCents)} of {formatMoney(month.budgetCents)}
          </span>
        </span>
        <RowSettlements settlements={month.settlements} />
        <MonthStatus {...month} />
        <ChevronRight size={18} aria-hidden="true" className="flex-none text-slate-400" />
      </Link>
    </li>
  );
}
