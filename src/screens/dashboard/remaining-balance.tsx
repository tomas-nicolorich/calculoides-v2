import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { monthBudgetQuery } from '../month/queries.ts';
import { DataCard } from '../ui/data-card.tsx';
import { BalanceSkeleton, BalanceSummary } from './balance-summary.tsx';

/** What is left of the incomes once the budget is taken out, in total and per Member. */
export function RemainingBalance({
  groupId,
  month,
}: {
  groupId: string;
  month: string;
}): ReactElement {
  const query = useQuery(monthBudgetQuery(groupId, month));
  return (
    <DataCard
      title="Remaining Balance"
      query={query}
      message="Couldn't load the Remaining Balance."
      skeleton={<BalanceSkeleton />}
    >
      {(budget) => <BalanceSummary budget={budget} />}
    </DataCard>
  );
}
