// What the Expenses page found: the count and total of every match, the rows of
// this page, or what to say when there are none.
import type { ReactElement } from 'react';
import { Info, Plus } from 'lucide-react';
import { monthAndYear } from '../../calendar/months.ts';
import { formatMoney } from '../../money/money.ts';
import { ClearFilters } from '../records/record-filters.tsx';
import { Button } from '../ui/button.tsx';
import { Pagination } from '../ui/pagination.tsx';
import { ExpenseRows } from './expense-rows.tsx';
import type { ExpensePage, ListedExpense } from './queries.ts';

interface Actions {
  onEdit: (expense: ListedExpense) => void;
  onDelete: (expense: ListedExpense) => void;
  onPage: (page: number) => void;
  onClear: () => void;
  /** Left out where the month on screen takes nothing new. */
  onAdd?: () => void;
}

function Empty({
  month,
  isFiltered,
  onClear,
  onAdd,
}: Pick<Actions, 'onClear' | 'onAdd'> & { month: string; isFiltered: boolean }): ReactElement {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <p className="text-sm text-slate-400">
        {isFiltered ? 'No expenses match these filters.' : `No expenses in ${monthAndYear(month)}.`}
      </p>
      {isFiltered && <ClearFilters onClick={onClear} />}
      {!isFiltered && onAdd !== undefined && (
        <Button
          variant="cta"
          size="sm"
          leadingIcon={<Plus size={14} aria-hidden="true" />}
          onClick={onAdd}
        >
          Add Expense
        </Button>
      )}
    </div>
  );
}

/** A tap opens a row on phones, for those the User may change. */
function Hint({ found }: { found: ExpensePage }): ReactElement | null {
  if (!found.expenses.some((expense) => expense.canChange)) {
    return null;
  }
  return (
    <p className="flex items-center gap-1.5 text-xs text-slate-500 md:hidden dark:text-slate-400">
      <Info size={14} aria-hidden="true" />
      {found.role === 'owner'
        ? 'Tap an Expense to edit it.'
        : 'Tap an Expense you paid to edit it.'}
    </p>
  );
}

export function ExpenseResults({
  found,
  month,
  isFiltered,
  onEdit,
  onDelete,
  onPage,
  onClear,
  onAdd,
}: Actions & { found: ExpensePage; month: string; isFiltered: boolean }): ReactElement {
  if (found.count === 0) {
    return <Empty month={month} isFiltered={isFiltered} onClear={onClear} onAdd={onAdd} />;
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
        <p>
          Showing <strong>{found.expenses.length}</strong> of {found.count}{' '}
          {found.count === 1 ? 'expense' : 'expenses'}
        </p>
        <p>
          Total{' '}
          <strong className="font-mono text-slate-900 tnum dark:text-white">
            {formatMoney(found.totalCents)}
          </strong>
        </p>
      </div>
      <Hint found={found} />
      <ExpenseRows expenses={found.expenses} onEdit={onEdit} onDelete={onDelete} />
      <Pagination page={found.page} pageSize={found.pageSize} total={found.count} onPage={onPage} />
    </div>
  );
}
