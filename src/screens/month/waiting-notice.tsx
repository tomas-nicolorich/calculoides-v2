// On the current month: the past months that still need archiving, each with a
// button to its page. A month without records is never one of them.
import type { ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import { Archive } from 'lucide-react';
import { monthAndYear, monthInAddress, monthName, yearOf } from '../../calendar/months.ts';
import type { OpenedGroup } from '../groups/queries.ts';
import { buttonClass } from '../ui/button.tsx';
import { keepMonth } from './month-search.ts';

/** What the Owner is told, and what every other Member is. */
function summary(count: number, isOwner: boolean): string {
  const one = count === 1;
  if (isOwner) {
    return `${count} past ${one ? 'month still needs' : 'months still need'} archiving.`;
  }
  return `${count} past ${one ? 'month is' : 'months are'} still open. The Owner can archive ${one ? 'it' : 'them'}.`;
}

export function WaitingNotice({ group }: { group: OpenedGroup }): ReactElement | null {
  const { id: groupId, currentMonth, role } = group;
  // Oldest first.
  const waiting = group.months.filter(
    ({ month, isArchived, hasRecords }) => month < currentMonth && !isArchived && hasRecords,
  );
  if (waiting.length === 0) {
    return null;
  }
  const named = (month: string) =>
    yearOf(month) === yearOf(currentMonth) ? monthName(month) : monthAndYear(month);

  return (
    <section
      aria-label="Months to archive"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
    >
      <p className="flex min-w-0 items-center gap-2">
        <Archive size={16} aria-hidden="true" className="flex-none" />
        {summary(waiting.length, role === 'owner')}
      </p>
      <div className="flex flex-wrap gap-2">
        {waiting.map(({ month }) => (
          <Link
            key={month}
            to="/history/$groupId/$month"
            params={{ groupId, month: monthInAddress(month) }}
            search={keepMonth}
            className={buttonClass({ variant: 'outline', size: 'sm' })}
          >
            Review {named(month)}
          </Link>
        ))}
      </div>
    </section>
  );
}
