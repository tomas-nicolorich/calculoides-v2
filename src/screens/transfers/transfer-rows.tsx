// The listed Transfers: rows on phones, and a table from `md` up. Where they can
// be opened, a row opens the details.
import type { ReactElement } from 'react';
import { formatMoney } from '../../money/money.ts';
import { amountClass, RecordTable, tableRowClass } from '../records/record-list.tsx';
import { PhoneRow } from '../records/record-parts.tsx';
import { cn } from '../ui/cn.ts';
import { RowMenu } from '../ui/row-menu.tsx';
import type { ListedTransfer } from './queries.ts';
import { TransferCategory, TransferPair } from './transfer-parts.tsx';

interface Actions {
  onOpen: (transfer: ListedTransfer) => void;
  onDelete: (transfer: ListedTransfer) => void;
}

interface Listed {
  transfers: ListedTransfer[];
  /** Left out where the list only shows them. */
  actions?: Actions;
}

function PhoneList({ transfers, actions }: Listed): ReactElement {
  return (
    <ul
      aria-label="Transfers"
      className="-mx-6 border-t border-slate-100 md:hidden dark:border-slate-800"
    >
      {transfers.map((transfer) => (
        <PhoneRow
          key={transfer.id}
          className="focus-visible:ring-brand-transfer"
          onOpen={
            actions &&
            (() => {
              actions.onOpen(transfer);
            })
          }
        >
          <span className="flex items-center gap-3">
            <TransferCategory transfer={transfer} />
            <span className={amountClass}>{formatMoney(transfer.amountCents)}</span>
          </span>
          <span className="mt-2 flex text-xs text-slate-500 dark:text-slate-400">
            <TransferPair giver={transfer.giver} receiver={transfer.receiver} />
          </span>
        </PhoneRow>
      ))}
    </ul>
  );
}

const columns = [
  { name: 'Transfer', className: 'w-[36%]' },
  { name: 'Members', className: 'w-[38%]' },
  { name: 'Amount', className: 'text-right' },
];

/** The button in the first cell, which covers the whole row. */
function OpenTransfer({
  transfer,
  onOpen,
}: {
  transfer: ListedTransfer;
  onOpen: Actions['onOpen'];
}): ReactElement {
  return (
    <button
      type="button"
      aria-label={`Details of ${transfer.category.name}, ${formatMoney(transfer.amountCents)} from ${transfer.giver.name} to ${transfer.receiver.name}`}
      onClick={() => {
        onOpen(transfer);
      }}
      className="flex w-full min-w-0 cursor-pointer text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-brand-transfer"
    >
      <TransferCategory transfer={transfer} />
    </button>
  );
}

function Table({ transfers, actions }: Listed): ReactElement {
  return (
    <RecordTable label="Transfers" columns={columns} hasOptions={actions !== undefined}>
      {transfers.map((transfer) => (
        <tr key={transfer.id} className={cn(tableRowClass, 'relative')}>
          <td className="py-3 pl-5">
            {actions === undefined ? (
              <span className="flex min-w-0">
                <TransferCategory transfer={transfer} />
              </span>
            ) : (
              <OpenTransfer transfer={transfer} onOpen={actions.onOpen} />
            )}
          </td>
          <td className="py-3 pl-4 text-sm text-slate-600 dark:text-slate-300">
            <TransferPair giver={transfer.giver} receiver={transfer.receiver} />
          </td>
          <td className={cn(amountClass, 'py-3 pl-4 text-right', actions === undefined && 'pr-5')}>
            {formatMoney(transfer.amountCents)}
          </td>
          {actions !== undefined && (
            <td className="py-3 pr-5 text-right">
              {transfer.canDelete && (
                // Above the button that covers the row.
                <span className="relative z-10">
                  <RowMenu
                    label={`Options for the Transfer of ${formatMoney(transfer.amountCents)} from ${transfer.giver.name}`}
                    onDelete={() => {
                      actions.onDelete(transfer);
                    }}
                  />
                </span>
              )}
            </td>
          )}
        </tr>
      ))}
    </RecordTable>
  );
}

export function TransferRows({ transfers, actions }: Listed): ReactElement {
  return (
    <>
      <PhoneList transfers={transfers} actions={actions} />
      <Table transfers={transfers} actions={actions} />
    </>
  );
}
