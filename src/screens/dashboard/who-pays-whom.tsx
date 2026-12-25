// Who should send how much to whom for the categories marked "Show who owes
// whom", for reference only: the app doesn't track these payments.
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AmountsOwedList } from '../amounts-owed/amounts-owed-list.tsx';
import { listedAmountsOwed } from '../amounts-owed/amounts-owed.ts';
import { monthBudgetQuery } from '../month/queries.ts';
import { DataCard } from '../ui/data-card.tsx';

/**
 * The card for the Current Period. It has no skeleton: only the loaded month says
 * whether a category is marked, and without one there is no card. A first load
 * that fails leaves that unknown, so then the card is there, with its Retry.
 */
export function WhoPaysWhom({
  groupId,
  month,
}: {
  groupId: string;
  month: string;
}): ReactElement | null {
  const query = useQuery({
    ...monthBudgetQuery(groupId, month),
    select: (budget) => (budget === null ? null : listedAmountsOwed(budget)),
  });
  // Unlike `isError`, this stays true while a Retry is on its way.
  const hasFailed = query.data === undefined && query.errorUpdatedAt > 0;
  if (!query.data && !hasFailed) {
    return null;
  }
  return (
    <DataCard
      title="Who pays whom"
      query={query}
      message="Couldn't load who pays whom."
      skeleton={null}
    >
      {(owed) => <AmountsOwedList owed={owed} />}
    </DataCard>
  );
}
