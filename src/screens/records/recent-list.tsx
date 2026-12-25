// What a dashboard card of the latest records holds, inside a `DataCard`.
import type { ReactElement, ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { keepMonth } from '../month/month-search.ts';
import { Button } from '../ui/button.tsx';
import { cn } from '../ui/cn.ts';
import { Skeleton } from '../ui/skeleton.tsx';

export const recentCount = 5;

interface RecentItem {
  key: string;
  icon: ReactNode;
  title: string;
  /** The line under the title. */
  details: ReactNode;
  amount: ReactNode;
}

export function RecentList({
  subtitle,
  page,
  groupId,
  items,
  empty,
  hint,
  add,
}: {
  subtitle: string;
  /** Where "View All" leads, for the same month. */
  page: '/expenses/$groupId' | '/transfers/$groupId';
  groupId: string;
  items: RecentItem[];
  /** What to say in place of the rows. */
  empty: string;
  /** Where to add the first one, if not from here. */
  hint?: string;
  /** Offers to add the first one. */
  add?: { label: string; onClick: () => void };
}): ReactElement {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-400">{subtitle}</p>
        <Link
          to={page}
          params={{ groupId }}
          search={keepMonth}
          className="text-sm font-medium text-brand-balance hover:underline"
        >
          View All
        </Link>
      </div>
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-8">
          <p className="text-sm text-slate-400">{empty}</p>
          {hint !== undefined && <p className="text-sm text-slate-400">{hint}</p>}
          {add !== undefined && (
            <Button variant="cta" size="sm" onClick={add.onClick}>
              {add.label}
            </Button>
          )}
        </div>
      ) : (
        <ul>
          {items.map((item, index) => (
            <li
              key={item.key}
              className={cn(
                'flex items-center gap-4 rounded-lg px-3 py-2',
                index % 2 === 0 && 'bg-slate-50 dark:bg-slate-800/40',
              )}
            >
              {item.icon}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                  {item.title}
                </p>
                <p className="mt-1 flex min-w-0 items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  {item.details}
                </p>
              </div>
              {item.amount}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function RecentSkeleton(): ReactElement {
  return (
    <div className="space-y-4">
      <Skeleton className="h-4 w-32" />
      {['first', 'second', 'third'].map((row) => (
        <div key={row} className="flex items-center gap-4 px-3 py-2">
          <Skeleton className="h-9 w-9 flex-none rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}
