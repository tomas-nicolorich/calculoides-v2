// Who should send how much to whom for the categories marked "Show who owes
// whom", for reference only: the app doesn't track these payments.
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { formatMoney } from '../../money/money.ts';
import { monthBudgetQuery } from '../month/queries.ts';
import { RecordMemberName } from '../records/record-parts.tsx';
import { Avatar } from '../ui/avatar.tsx';
import { DataCard } from '../ui/data-card.tsx';
import { paymentsOf } from './payments.ts';

type Payment = NonNullable<ReturnType<typeof paymentsOf>>[number];

/** A side of a payment. The User reads as "You". */
function Side({ member }: { member: Payment['sender'] }): ReactElement {
  if (!member.isSelf) {
    return <RecordMemberName member={member} />;
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <Avatar size="xs" name={member.name} colorIndex={member.colorIndex} />
      <strong className="font-semibold">You</strong>
    </span>
  );
}

function Payments({ payments }: { payments: Payment[] }): ReactElement {
  return (
    <div className="space-y-4">
      {payments.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-400">Nobody owes anything</p>
      ) : (
        <ul aria-label="Payments" className="space-y-2">
          {payments.map(({ sender, receiver, amount }) => (
            <li
              key={`${sender.id}:${receiver.id}`}
              className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:bg-slate-800/40 dark:text-white"
            >
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <Side member={sender} />
                <ArrowRight size={14} aria-hidden="true" className="flex-none text-slate-400" />
                <span className="sr-only">to</span>
                <Side member={receiver} />
              </span>
              <span className="flex-none font-mono font-semibold tnum">{formatMoney(amount)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Based on the categories marked for this. The app doesn&apos;t track these payments.
      </p>
    </div>
  );
}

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
    select: (budget) => (budget === null ? null : paymentsOf(budget)),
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
      {(payments) => <Payments payments={payments} />}
    </DataCard>
  );
}
