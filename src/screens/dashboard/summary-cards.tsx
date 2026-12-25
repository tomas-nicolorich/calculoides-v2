// The dashboard's cards beside the Budget Categories.
import type { ReactElement } from 'react';
import { RecentExpenses } from '../expenses/recent-expenses.tsx';
import type { MonthState } from '../month/queries.ts';
import { RecentTransfers } from '../transfers/recent-transfers.tsx';
import { IncomeOverview } from './income-overview.tsx';
import { RemainingBalance } from './remaining-balance.tsx';
import { WhoPaysWhom } from './who-pays-whom.tsx';

export function SummaryCards({
  groupId,
  month,
  state,
  onAddExpense,
}: {
  groupId: string;
  month: string;
  state: MonthState;
  /** Left out where the month takes nothing new. */
  onAddExpense?: () => void;
}): ReactElement {
  return (
    <div className="flex min-w-0 flex-col gap-6 3xl:col-span-2 3xl:grid 3xl:grid-cols-2 3xl:items-start">
      <IncomeOverview groupId={groupId} month={month} state={state} />
      <RemainingBalance groupId={groupId} month={month} />
      {state === 'current' && <WhoPaysWhom groupId={groupId} month={month} />}
      <RecentExpenses groupId={groupId} month={month} onAdd={onAddExpense} />
      <RecentTransfers groupId={groupId} month={month} state={state} />
    </div>
  );
}
