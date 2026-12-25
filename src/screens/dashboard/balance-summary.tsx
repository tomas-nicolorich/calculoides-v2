// What the Remaining Balance card holds: the total, and a tile for each Member.
import type { ReactElement } from 'react';
import { groupFigures, memberFigures } from '../../calculations/period.ts';
import { formatMoney } from '../../money/money.ts';
import type { fetchMonthBudget } from '../../server/months.functions.ts';
import { Avatar } from '../ui/avatar.tsx';
import { cn } from '../ui/cn.ts';
import { Skeleton } from '../ui/skeleton.tsx';
import { StatFigure } from '../ui/stat-figure.tsx';

type Budget = NonNullable<Awaited<ReturnType<typeof fetchMonthBudget>>>;

export function BalanceSummary({ budget }: { budget: Budget }): ReactElement {
  const group = groupFigures(budget);
  const figures = memberFigures(budget);
  return (
    <div className="space-y-6">
      <StatFigure
        label="Total Group Remaining"
        value={formatMoney(group.remainingBalance)}
        negative={group.remainingBalance < 0}
      />
      <ul aria-label="Remaining Balance per Member" className="space-y-4">
        {budget.members.map((member, index) => {
          const quota = figures.get(member.id)?.quota ?? 0;
          const remaining = figures.get(member.id)?.remainingBalance ?? member.income;
          return (
            <li key={member.id} className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/40">
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 font-semibold text-slate-900 dark:text-white">
                  <Avatar size="xs" name={member.name} colorIndex={index} />
                  <span className="truncate">{member.name}</span>
                </span>
                <span
                  className={cn(
                    'flex-none font-mono font-semibold tnum',
                    remaining < 0 ? 'text-brand-expense' : 'text-slate-900 dark:text-white',
                  )}
                >
                  {formatMoney(remaining)}
                </span>
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <div>
                  Income: <span className="font-mono tnum">{formatMoney(member.income)}</span>
                </div>
                <div>
                  Budgeted: <span className="font-mono tnum">{formatMoney(quota)}</span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function BalanceSkeleton(): ReactElement {
  return (
    <div className="space-y-6" data-testid="balance-skeleton">
      <div className="space-y-2">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-8 w-44" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-16 w-full rounded-lg" />
        <Skeleton className="h-16 w-full rounded-lg" />
      </div>
    </div>
  );
}
