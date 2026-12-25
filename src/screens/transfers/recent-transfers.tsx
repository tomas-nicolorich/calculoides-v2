// The dashboard card of the month's latest Transfers.
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRightLeft } from 'lucide-react';
import { formatMoney } from '../../money/money.ts';
import type { MonthState } from '../month/queries.ts';
import { recentCount, RecentList, RecentSkeleton } from '../records/recent-list.tsx';
import { DataCard } from '../ui/data-card.tsx';
import { monthTransfersQuery, type ListedTransfer } from './queries.ts';
import { TransferPair } from './transfer-parts.tsx';

function item({ id, amountCents, category, giver, receiver }: ListedTransfer) {
  return {
    key: id,
    icon: (
      <span
        aria-hidden="true"
        className="inline-grid h-9 w-9 flex-none place-items-center rounded-lg bg-brand-transfer/10 text-brand-transfer"
      >
        <ArrowRightLeft size={18} />
      </span>
    ),
    title: category.name,
    details: <TransferPair giver={giver} receiver={receiver} />,
    amount: (
      <span className="flex-none font-mono text-sm font-semibold text-slate-900 tnum dark:text-white">
        {formatMoney(amountCents)}
      </span>
    ),
  };
}

export function RecentTransfers({
  groupId,
  month,
  state,
}: {
  groupId: string;
  month: string;
  state: MonthState;
}): ReactElement {
  // Both kinds of Open Period take Transfers.
  const takesTransfers = state === 'current' || state === 'past-open';
  const query = useQuery(monthTransfersQuery(groupId, month));

  return (
    <DataCard
      title="Budget Transfers"
      query={query}
      message="Couldn't load the Budget Transfers."
      skeleton={<RecentSkeleton />}
    >
      {({ transfers }) => (
        <RecentList
          subtitle="Money moved between members"
          page="/transfers/$groupId"
          groupId={groupId}
          items={transfers.slice(0, recentCount).map((transfer) => item(transfer))}
          empty="No recent transfers"
          hint={takesTransfers ? 'To record one, open a category.' : undefined}
        />
      )}
    </DataCard>
  );
}
