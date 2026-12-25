// What the dashboard does with Expenses: the card of the month's latest ones, and
// the quick add.
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Receipt } from 'lucide-react';
import { formatMoney } from '../../money/money.ts';
import { recentCount, RecentList, RecentSkeleton } from '../records/recent-list.tsx';
import { Avatar } from '../ui/avatar.tsx';
import { DataCard } from '../ui/data-card.tsx';
import { monthExpensesQuery, type ListedExpense } from './queries.ts';
import { useExpenseDialog } from './use-expense-dialog.tsx';

export function useQuickExpense(groupId: string, month: string) {
  return useExpenseDialog({
    groupId,
    month,
    addDescription: 'Log a spend against a category and the member who paid.',
  });
}

function item({ id, description, amountCents, category, payer }: ListedExpense) {
  const [first] = payer.name.trim().split(/\s+/u);
  return {
    key: id,
    icon: (
      <span
        aria-hidden="true"
        className="inline-grid h-9 w-9 flex-none place-items-center rounded-lg bg-brand-expense/10 text-brand-expense"
      >
        <Receipt size={18} />
      </span>
    ),
    title: description,
    details: (
      <>
        <Avatar size="xs" name={payer.name} colorIndex={payer.colorIndex} />
        <span>{first}</span>
        <span aria-hidden="true">·</span>
        <span className="truncate">{category.name}</span>
      </>
    ),
    amount: (
      <span className="flex-none font-mono text-sm font-semibold text-brand-expense tnum">
        -{formatMoney(amountCents)}
      </span>
    ),
  };
}

export function RecentExpenses({
  groupId,
  month,
  onAdd,
}: {
  groupId: string;
  month: string;
  /** Left out where the month takes nothing new. */
  onAdd?: () => void;
}): ReactElement {
  const query = useQuery(monthExpensesQuery(groupId, month));

  return (
    <DataCard
      title="Recent Expenses"
      query={query}
      message="Couldn't load the Recent Expenses."
      skeleton={<RecentSkeleton />}
    >
      {({ expenses }) => (
        <RecentList
          subtitle="Latest 5 spends"
          page="/expenses/$groupId"
          groupId={groupId}
          items={expenses.slice(0, recentCount).map((expense) => item(expense))}
          empty="No recent expenses"
          add={onAdd && { label: 'Add your first expense', onClick: onAdd }}
        />
      )}
    </DataCard>
  );
}
