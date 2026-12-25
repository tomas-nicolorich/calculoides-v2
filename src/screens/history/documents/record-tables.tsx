// What only a Monthly Report lists: the Amounts Owed, and every Expense and
// Transfer of the month, oldest first.
import type { ReactElement } from 'react';
import { periodTotals } from '../../../calculations/period.ts';
import { shortDate } from '../../../calendar/months.ts';
import { formatMoney } from '../../../money/money.ts';
import { printedName } from '../../member-names.ts';
import type { FullMonth } from '../../month/queries.ts';
import { paymentsByJoining } from '../../payments/payments.ts';
import { DocumentSection, DocumentTable } from './document-table.tsx';

const amount = { name: 'Amount', width: 'w-[15%]', isNumber: true };
const date = { name: 'Date', width: 'w-[14%]' };

/** Left out while no category is marked "Show who owes whom". */
export function AmountsOwedTable({ budget }: { budget: FullMonth['budget'] }): ReactElement | null {
  const payments = paymentsByJoining(budget);
  if (payments === null) {
    return null;
  }
  return (
    <DocumentSection title="Amounts Owed">
      {payments.length === 0 ? (
        <p>Nobody owes anything</p>
      ) : (
        <DocumentTable
          columns={[{ name: 'From' }, { name: 'To' }, amount]}
          rows={payments.map(({ sender, receiver, amount: cents }) => ({
            key: `${sender.id}:${receiver.id}`,
            cells: [printedName(sender), printedName(receiver), formatMoney(cents)],
          }))}
        />
      )}
    </DocumentSection>
  );
}

export function ExpensesTable({ data }: { data: FullMonth }): ReactElement {
  return (
    <DocumentSection title="Expenses">
      {data.expenses.length === 0 ? (
        <p>None</p>
      ) : (
        <DocumentTable
          columns={[
            { name: 'Expense' },
            date,
            { name: 'Category', width: 'w-[18%]' },
            { name: 'Paid by', width: 'w-[18%]' },
            amount,
          ]}
          rows={data.expenses.toReversed().map((expense) => ({
            key: expense.id,
            cells: [
              expense.description,
              shortDate(expense.date),
              expense.category.name,
              printedName(expense.payer),
              formatMoney(expense.amountCents),
            ],
          }))}
          totals={['Total', null, null, null, formatMoney(periodTotals(data.budget).spent)]}
        />
      )}
    </DocumentSection>
  );
}

export function TransfersTable({ data }: { data: FullMonth }): ReactElement {
  return (
    <DocumentSection title="Transfers">
      {data.transfers.length === 0 ? (
        <p>None</p>
      ) : (
        <DocumentTable
          columns={[
            { name: 'Category' },
            date,
            { name: 'From', width: 'w-[22%]' },
            { name: 'To', width: 'w-[22%]' },
            amount,
          ]}
          rows={data.transfers.toReversed().map((transfer) => ({
            key: transfer.id,
            cells: [
              transfer.category.name,
              shortDate(transfer.date),
              printedName(transfer.giver),
              printedName(transfer.receiver),
              formatMoney(transfer.amountCents),
            ],
          }))}
        />
      )}
    </DocumentSection>
  );
}
