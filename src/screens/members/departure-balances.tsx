// What a Member's departure means, and their balance in each Open Period.
import type { ReactElement } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { monthName, yearOf } from '../../calendar/months.ts';
import { formatMoney } from '../../money/money.ts';
import type { fetchDepartureBalances } from '../../server/members.functions.ts';
import { LoadError } from '../ui/load-error.tsx';
import { Skeleton } from '../ui/skeleton.tsx';

type Departure = Awaited<ReturnType<typeof fetchDepartureBalances>>;

function standing(cents: number): { text: string; color: string } {
  if (cents < 0) {
    return { text: 'under quota', color: 'text-brand-expense' };
  }
  if (cents > 0) {
    return { text: 'over quota', color: 'text-emerald-600 dark:text-emerald-400' };
  }
  return { text: 'even', color: 'text-slate-500 dark:text-slate-400' };
}

function Row({ month, cents }: { month: string; cents: number }): ReactElement {
  const { text, color } = standing(cents);
  return (
    <li className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-2 text-sm last:border-0 dark:border-slate-800">
      <span className="text-slate-600 dark:text-slate-300">{`${monthName(month)} ${yearOf(month)}`}</span>
      <span className="text-right">
        <span className="block font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
          {formatMoney(Math.abs(cents))}
        </span>
        <span className={`text-xs ${color}`}>{text}</span>
      </span>
    </li>
  );
}

/**
 * `before` is followed by the month until whose end the departure still counts.
 * `label` names the list of balances.
 */
export function DepartureBalances({
  query,
  before,
  label,
}: {
  query: UseQueryResult<Departure>;
  before: string;
  label: string;
}): ReactElement {
  const { data, isError, refetch } = query;
  const until = data ? monthName(data.currentMonth) : 'this month';
  return (
    <>
      <p className="text-sm text-slate-600 dark:text-slate-300">{`${before} until the end of ${until}.`}</p>
      {isError && (
        <LoadError
          message="Couldn't load the balances."
          stale={data !== undefined}
          onRetry={() => void refetch()}
        />
      )}
      {data === undefined && !isError && (
        <Skeleton className="h-12 w-full" data-testid="balances-skeleton" />
      )}
      {data && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</h3>
          {/* Scrolls, so that many Open Periods don't push the buttons away. */}
          <ul
            aria-label={label}
            className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800"
          >
            {data.balances.map(({ month, cents }) => (
              <Row key={month} month={month} cents={cents} />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
