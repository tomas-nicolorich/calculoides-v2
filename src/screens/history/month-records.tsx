// All of a month's Expenses and Transfers on its page, which only shows them.
import type { ReactElement } from 'react';
import { monthAndYear } from '../../calendar/months.ts';
import { ExpenseRows } from '../expenses/expense-rows.tsx';
import type { FullMonth } from '../month/queries.ts';
import { EmptyList } from '../records/record-list.tsx';
import { TransferRows } from '../transfers/transfer-rows.tsx';
import { TitledCard } from '../ui/titled-card.tsx';

export function MonthRecords({ month, data }: { month: string; data: FullMonth }): ReactElement {
  return (
    <>
      <TitledCard title="Expenses">
        {data.expenses.length === 0 ? (
          <EmptyList message={`No expenses in ${monthAndYear(month)}.`} />
        ) : (
          <ExpenseRows expenses={data.expenses} />
        )}
      </TitledCard>
      <TitledCard title="Transfers">
        {data.transfers.length === 0 ? (
          <EmptyList message={`No transfers in ${monthAndYear(month)}.`} />
        ) : (
          <TransferRows transfers={data.transfers} />
        )}
      </TitledCard>
    </>
  );
}
