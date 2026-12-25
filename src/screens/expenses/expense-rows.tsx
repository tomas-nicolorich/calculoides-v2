// The listed Expenses: rows on phones, which open to edit where the User may
// change them, and a table from `md` up.
import type { ReactElement } from 'react';
import { Receipt } from 'lucide-react';
import { shortDate } from '../../calendar/months.ts';
import { formatMoney } from '../../money/money.ts';
import { amountClass, RecordTable, tableRowClass } from '../records/record-list.tsx';
import { PhoneRow, RecordMemberName } from '../records/record-parts.tsx';
import { CategoryIcon } from '../ui/category-icon.tsx';
import { cn } from '../ui/cn.ts';
import { RowMenu } from '../ui/row-menu.tsx';
import type { ListedExpense } from './queries.ts';

interface Actions {
  onEdit: (expense: ListedExpense) => void;
  onDelete: (expense: ListedExpense) => void;
}

function Marker(): ReactElement {
  return (
    <span
      aria-hidden="true"
      className="inline-grid h-9.5 w-9.5 flex-none place-items-center rounded-lg bg-brand-expense/10 text-brand-expense"
    >
      <Receipt size={16} />
    </span>
  );
}

/** The description over the date. */
function What({ expense }: { expense: ListedExpense }): ReactElement {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <Marker />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">
          {expense.description}
        </span>
        <span className="mt-0.5 block font-mono text-xs text-slate-500 tnum dark:text-slate-400">
          {shortDate(expense.date)}
        </span>
      </span>
    </span>
  );
}

function CategoryName({ category }: { category: ListedExpense['category'] }): ReactElement {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
      <CategoryIcon icon={category.icon} size="xs" />
      <span className="truncate">{category.name}</span>
    </span>
  );
}

interface Listed {
  expenses: ListedExpense[];
  /** Left out where the list only shows them. */
  actions?: Actions;
}

function PhoneList({ expenses, actions }: Listed): ReactElement {
  return (
    <ul
      aria-label="Expenses"
      className="-mx-6 border-t border-slate-100 md:hidden dark:border-slate-800"
    >
      {expenses.map((expense) => (
        <PhoneRow
          key={expense.id}
          onOpen={
            actions !== undefined && expense.canChange
              ? () => {
                  actions.onEdit(expense);
                }
              : undefined
          }
        >
          <span className="flex items-center gap-3">
            <What expense={expense} />
            <span className={amountClass}>{formatMoney(expense.amountCents)}</span>
          </span>
          <span className="mt-2.5 flex items-center justify-between gap-3">
            <CategoryName category={expense.category} />
            <span className="flex flex-none items-center text-sm text-slate-600 dark:text-slate-300">
              <RecordMemberName member={expense.payer} />
            </span>
          </span>
        </PhoneRow>
      ))}
    </ul>
  );
}

const columns = [
  { name: 'Expense', className: 'w-[34%]' },
  { name: 'Category' },
  { name: 'Paid by' },
  { name: 'Amount', className: 'text-right' },
];

function Table({ expenses, actions }: Listed): ReactElement {
  return (
    <RecordTable label="Expenses" columns={columns} hasOptions={actions !== undefined}>
      {expenses.map((expense) => (
        <tr key={expense.id} className={tableRowClass}>
          <td className="py-3 pl-5">
            <span className="flex min-w-0">
              <What expense={expense} />
            </span>
          </td>
          <td className="py-3 pl-4">
            <span className="flex min-w-0">
              <CategoryName category={expense.category} />
            </span>
          </td>
          <td className="py-3 pl-4 text-sm text-slate-600 dark:text-slate-300">
            <span className="flex min-w-0">
              <RecordMemberName member={expense.payer} />
            </span>
          </td>
          <td className={cn(amountClass, 'py-3 pl-4 text-right', actions === undefined && 'pr-5')}>
            {formatMoney(expense.amountCents)}
          </td>
          {actions !== undefined && (
            <td className="py-3 pr-5 text-right">
              {expense.canChange && (
                <RowMenu
                  label={`Options for ${expense.description}`}
                  onEdit={() => {
                    actions.onEdit(expense);
                  }}
                  onDelete={() => {
                    actions.onDelete(expense);
                  }}
                />
              )}
            </td>
          )}
        </tr>
      ))}
    </RecordTable>
  );
}

export function ExpenseRows({ expenses, actions }: Listed): ReactElement {
  return (
    <>
      <PhoneList expenses={expenses} actions={actions} />
      <Table expenses={expenses} actions={actions} />
    </>
  );
}
