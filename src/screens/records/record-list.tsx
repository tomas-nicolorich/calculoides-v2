// What the lists of Expenses and of Transfers are made of, around their rows.
import type { ReactElement, ReactNode } from 'react';
import { Info } from 'lucide-react';
import { cn } from '../ui/cn.ts';
import { Skeleton } from '../ui/skeleton.tsx';
import { ClearFilters } from './record-filters.tsx';

/** How many of the matches are on this page, with `total` on the right. */
export function ListSummary({
  shown,
  count,
  one,
  many,
  total,
}: {
  shown: number;
  count: number;
  /** What one of them is called. */
  one: string;
  many: string;
  total?: ReactNode;
}): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
      <p>
        Showing <strong>{shown}</strong> of {count} {count === 1 ? one : many}
      </p>
      {total}
    </div>
  );
}

/** What a tap does, above the rows of the phone list. */
export function PhoneHint({ children }: { children: ReactNode }): ReactElement {
  return (
    <p className="flex items-center gap-1.5 text-xs text-slate-500 md:hidden dark:text-slate-400">
      <Info size={14} aria-hidden="true" />
      {children}
    </p>
  );
}

/** In place of the rows: nothing matches the filters, or the month has nothing. */
export function EmptyList({
  message,
  onClear,
  children,
}: {
  message: string;
  /** Offers to drop the filters, which are what left nothing. */
  onClear?: () => void;
  /** What to do about an empty month. */
  children?: ReactNode;
}): ReactElement {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <p className="text-sm text-slate-400">{message}</p>
      {onClear !== undefined && <ClearFilters onClick={onClear} />}
      {children}
    </div>
  );
}

const headClass =
  'py-3 text-[11px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500';

/** The class of a row of the table. */
export const tableRowClass =
  'border-b border-slate-100 last:border-b-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40';

export const amountClass = 'font-mono text-sm font-semibold text-slate-900 tnum dark:text-white';

/**
 * The table from `md` up. The last column holds the amounts, and one more
 * follows it for each row's options, unless the list only shows its records.
 */
export function RecordTable({
  label,
  columns,
  hasOptions,
  children,
}: {
  label: string;
  /** The first one takes the width in `className`. */
  columns: { name: string; className?: string }[];
  hasOptions: boolean;
  /** The rows. */
  children: ReactNode;
}): ReactElement {
  return (
    <div className="hidden overflow-hidden rounded-2xl border border-slate-100 md:block dark:border-slate-800">
      <table aria-label={label} className="w-full table-fixed text-left">
        <thead className="border-b border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50">
          <tr>
            {columns.map((column, index) => (
              <th
                key={column.name}
                scope="col"
                className={cn(
                  headClass,
                  index === 0 ? 'pl-5' : 'pl-4',
                  !hasOptions && index === columns.length - 1 && 'pr-5',
                  column.className,
                )}
              >
                {column.name}
              </th>
            ))}
            {hasOptions && (
              <th scope="col" className="w-20">
                <span className="sr-only">Options</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function RecordRowsSkeleton({ testId }: { testId: string }): ReactElement {
  return (
    <div className="space-y-3" data-testid={testId}>
      {['first', 'second', 'third', 'fourth', 'fifth', 'sixth'].map((row) => (
        <div key={row} className="flex items-center gap-3 py-1">
          <Skeleton className="h-9 w-9 flex-none rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}
