import type { ReactElement } from 'react';
import { BudgetCategories } from '../categories/budget-categories.tsx';
import { NoAccess } from '../groups/no-access.tsx';
import { ArchivedNotice } from '../month/archived-notice.tsx';
import { useMonth } from '../month/use-month.ts';
import { LoadError } from '../ui/load-error.tsx';
import { DashboardHeader } from './dashboard-header.tsx';
import { IncomeOverview } from './income-overview.tsx';
import { RemainingBalance } from './remaining-balance.tsx';

const pageClass = 'p-4 md:p-8 max-w-7xl mx-auto space-y-8';

/** A Group's figures for one month. Each section loads on its own. */
export function DashboardPage({ groupId }: { groupId: string }): ReactElement {
  const { group, month, isCurrent, isArchived, isPastOpen, select } = useMonth(groupId);

  if (group.data === null) {
    return (
      <div className={pageClass}>
        <NoAccess />
      </div>
    );
  }

  return (
    <div className={pageClass}>
      <DashboardHeader groupId={groupId} month={month} onSelectMonth={select} />
      {group.isError && (
        <LoadError
          message="Couldn't load this Group."
          stale={group.data !== undefined}
          onRetry={() => void group.refetch()}
        />
      )}
      {isArchived && <ArchivedNotice />}
      {/* The key drops what was typed for one month when another comes up. */}
      <div
        key={`${groupId}:${month}`}
        className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2 3xl:grid-cols-3"
      >
        <div className="flex min-w-0 flex-col gap-6 3xl:col-span-2 3xl:grid 3xl:grid-cols-2 3xl:items-start">
          <IncomeOverview
            groupId={groupId}
            month={month}
            isCurrent={isCurrent}
            isPastOpen={isPastOpen}
          />
          <RemainingBalance groupId={groupId} month={month} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <BudgetCategories
            groupId={groupId}
            month={month}
            isCurrent={isCurrent}
            isPastOpen={isPastOpen}
          />
        </div>
      </div>
    </div>
  );
}
