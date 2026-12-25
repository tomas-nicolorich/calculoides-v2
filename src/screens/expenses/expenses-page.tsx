import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DeleteAll } from '../records/delete-all.tsx';
import { RecordRowsSkeleton } from '../records/record-list.tsx';
import { RecordsScreen, useRecordsView } from '../records/records-screen.tsx';
import { AddButton } from '../ui/add-button.tsx';
import { QueryLoad } from '../ui/query-load.tsx';
import { ExpenseResults } from './expense-results.tsx';
import { expensesQuery, monthExpensesQuery } from './queries.ts';
import { useExpenseDialog } from './use-expense-dialog.tsx';

function Expenses({
  groupId,
  view,
}: {
  groupId: string;
  view: ReturnType<typeof useRecordsView>;
}): ReactElement {
  const { month, isArchived, records } = view;
  const query = useQuery(expensesQuery(groupId, { month, ...records.filters, page: records.page }));
  const dialogs = useExpenseDialog({
    groupId,
    month,
    addDescription: 'Record an Expense and assign it to the member who paid.',
  });
  const add = isArchived ? undefined : dialogs.add;
  const total = useQuery(monthExpensesQuery(groupId, month));

  return (
    <RecordsScreen
      groupId={groupId}
      view={view}
      title="All Expenses"
      subtitle="Every recorded Expense for this group"
      actions={
        <>
          <DeleteAll groupId={groupId} view={view} records="expenses" total={total} />
          {add !== undefined && <AddButton label="Add Expense" onClick={add} />}
        </>
      }
    >
      <QueryLoad
        query={query}
        message="Couldn't load the Expenses."
        skeleton={<RecordRowsSkeleton testId="expenses-skeleton" />}
      >
        {(found) => (
          <ExpenseResults
            found={found}
            month={month}
            isFiltered={records.active > 0}
            onEdit={dialogs.edit}
            onDelete={dialogs.remove}
            onPage={records.turn}
            onClear={records.clear}
            onAdd={add}
          />
        )}
      </QueryLoad>
      {dialogs.dialog}
    </RecordsScreen>
  );
}

/** The Expenses of one month, or between two dates. */
export function ExpensesPage({ groupId }: { groupId: string }): ReactElement {
  const view = useRecordsView(groupId, { hasDates: true });
  // The key drops what was typed or opened for one month when another comes up.
  return <Expenses key={`${groupId}:${view.month}`} groupId={groupId} view={view} />;
}
