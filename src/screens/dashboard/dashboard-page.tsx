import type { ReactElement } from 'react';
import { BudgetCategories } from '../categories/budget-categories.tsx';
import { useCategoryDeletion } from '../categories/use-category-deletion.tsx';
import { useQuickExpense } from '../expenses/recent-expenses.tsx';
import { NoAccess } from '../groups/no-access.tsx';
import { ArchivedNotice } from '../month/archived-notice.tsx';
import { useMonth } from '../month/use-month.ts';
import { WaitingNotice } from '../month/waiting-notice.tsx';
import { LoadError } from '../ui/load-error.tsx';
import { DashboardHeader } from './dashboard-header.tsx';
import { SummaryCards } from './summary-cards.tsx';

// The extra room below, on phones, keeps the round add button off the last card.
const pageClass = 'p-4 pb-20 md:p-8 max-w-7xl mx-auto space-y-8';

/** A Group's figures for one month. Each section loads on its own. */
export function DashboardPage({ groupId }: { groupId: string }): ReactElement {
  const { group, month, named, state, select } = useMonth(groupId);
  const expense = useQuickExpense(groupId, month);
  const addExpense = state === 'archived' ? undefined : expense.add;
  const deletion = useCategoryDeletion(groupId, month);

  if (group.data === null) {
    return (
      <div className={pageClass}>
        <NoAccess />
      </div>
    );
  }

  return (
    <div className={pageClass}>
      <DashboardHeader
        groupId={groupId}
        month={month}
        onSelectMonth={select}
        onAddExpense={addExpense}
      />
      {group.isError && (
        <LoadError
          message="Couldn't load this Group."
          stale={group.data !== undefined}
          onRetry={() => void group.refetch()}
        />
      )}
      {state === 'current' && group.data !== undefined && <WaitingNotice group={group.data} />}
      {state === 'archived' && <ArchivedNotice groupId={groupId} month={month} />}
      {/*
       * The key drops what was typed for one month when another is chosen. It is
       * the address's month, so that a form stays open while its month ends.
       */}
      <div
        key={`${groupId}:${named ?? ''}`}
        className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2 3xl:grid-cols-3"
      >
        <SummaryCards groupId={groupId} month={month} state={state} onAddExpense={addExpense} />
        <div className="flex min-w-0 flex-col gap-6">
          <BudgetCategories groupId={groupId} month={month} state={state} deletion={deletion} />
        </div>
      </div>
      {expense.dialog}
      {deletion.dialog}
    </div>
  );
}
