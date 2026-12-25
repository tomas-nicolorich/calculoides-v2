// How a Transfer shows, in the list, its details and the dashboard.
import type { ReactElement } from 'react';
import { ArrowRight } from 'lucide-react';
import { shortDate } from '../../calendar/months.ts';
import { RecordMemberName } from '../records/record-parts.tsx';
import { CategoryIcon } from '../ui/category-icon.tsx';
import type { ListedTransfer } from './queries.ts';

/** The category's name over the date, beside its icon in the colour of Transfers. */
export function TransferCategory({ transfer }: { transfer: ListedTransfer }): ReactElement {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <CategoryIcon
        icon={transfer.category.icon}
        className="bg-brand-transfer/10 text-brand-transfer"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">
          {transfer.category.name}
        </span>
        <span className="mt-0.5 block font-mono text-xs text-slate-500 tnum dark:text-slate-400">
          {shortDate(transfer.date)}
        </span>
      </span>
    </span>
  );
}

/** Who gave, an arrow, and who received. */
export function TransferPair({
  giver,
  receiver,
  isFull = false,
}: Pick<ListedTransfer, 'giver' | 'receiver'> & { isFull?: boolean }): ReactElement {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <RecordMemberName member={giver} isFull={isFull} />
      <ArrowRight size={14} aria-hidden="true" className="flex-none text-slate-400" />
      <span className="sr-only">to</span>
      <RecordMemberName member={receiver} isFull={isFull} />
    </span>
  );
}
