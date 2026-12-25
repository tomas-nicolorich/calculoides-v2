// What the Income Overview shows while nothing is being changed.
import type { ReactElement } from 'react';
import { memberResults, type MonthResults } from '../../calculations/results.ts';
import { formatMoney } from '../../money/money.ts';
import type { Member } from '../month/queries.ts';
import { MemberBar } from '../ui/member-bar.tsx';
import { Skeleton } from '../ui/skeleton.tsx';
import { StatFigure } from '../ui/stat-figure.tsx';

export function IncomeSummary({
  members,
  results,
}: {
  members: Member[];
  results: MonthResults;
}): ReactElement {
  const resultOf = memberResults(results);
  const total = members.reduce((sum, member) => sum + member.income, 0);
  return (
    <div className="space-y-6">
      <StatFigure label="Total Group Income" value={formatMoney(total)} />
      <MemberBar
        members={members.map((member) => ({
          id: member.id,
          name: member.name,
          percentage: resultOf(member.id).incomePercentage,
          amount: formatMoney(member.income),
        }))}
      />
    </div>
  );
}

export function IncomeSkeleton(): ReactElement {
  return (
    <div className="space-y-6" data-testid="incomes-skeleton">
      <div className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-44" />
      </div>
      <Skeleton className="h-4 w-full rounded-full" />
      <div className="space-y-3">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-full" />
      </div>
    </div>
  );
}
