// A month's payments as "Who pays whom" lists them, on the dashboard and on the
// month's History page.
import type { ReactElement } from 'react';
import { ArrowRight } from 'lucide-react';
import { formatMoney } from '../../money/money.ts';
import { RecordMemberName } from '../records/record-parts.tsx';
import { Avatar } from '../ui/avatar.tsx';
import type { paymentsOf } from './payments.ts';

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

export function PaymentList({ payments }: { payments: Payment[] }): ReactElement {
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
