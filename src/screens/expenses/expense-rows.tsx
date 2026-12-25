// The listed Expenses: rows to tap on phones, and a table from `md` up.
import type { ReactElement } from 'react';
import { Receipt } from 'lucide-react';
import { shortDate } from '../../calendar/months.ts';
import { formatMoney } from '../../money/money.ts';
import { PhoneRow, RecordMemberName } from '../records/record-parts.tsx';
import { CategoryIcon } from '../ui/category-icon.tsx';
import { RowMenu } from '../ui/row-menu.tsx';
import { Skeleton } from '../ui/skeleton.tsx';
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

const amountClass = 'font-mono text-sm font-semibold text-slate-900 tnum dark:text-white';

function PhoneList({
  expenses,
  onEdit,
}: {
  expenses: ListedExpense[];
  onEdit: Actions['onEdit'];
}): ReactElement {
  return (
    <ul
      aria-label="Expenses"
      className="-mx-6 border-t border-slate-100 md:hidden dark:border-slate-800"
    >
      {expenses.map((expense) => (
        <PhoneRow
          key={expense.id}
          onOpen={
            expense.canChange
              ? () => {
                  onEdit(expense);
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

const headClass =
  'py-3 text-[11px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500';

function Table({
  expenses,
  onEdit,
  onDelete,
}: Actions & { expenses: ListedExpense[] }): ReactElement {
  return (
    <div className="hidden overflow-hidden rounded-2xl border border-slate-100 md:block dark:border-slate-800">
      <table aria-label="Expenses" className="w-full table-fixed text-left">
        <thead className="border-b border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50">
          <tr>
            <th scope="col" className={`${headClass} w-[34%] pl-5`}>
              Expense
            </th>
            <th scope="col" className={`${headClass} pl-4`}>
              Category
            </th>
            <th scope="col" className={`${headClass} pl-4`}>
              Payer
            </th>
            <th scope="col" className={`${headClass} pl-4 text-right`}>
              Amount
            </th>
            <th scope="col" className="w-20">
              <span className="sr-only">Options</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {expenses.map((expense) => (
            <tr
              key={expense.id}
              className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40"
            >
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
              <td className={`${amountClass} py-3 pl-4 text-right`}>
                {formatMoney(expense.amountCents)}
              </td>
              <td className="py-3 pr-5 text-right">
                {expense.canChange && (
                  <RowMenu
                    label={`Options for ${expense.description}`}
                    onEdit={() => {
                      onEdit(expense);
                    }}
                    onDelete={() => {
                      onDelete(expense);
                    }}
                  />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ExpenseRows({
  expenses,
  onEdit,
  onDelete,
}: Actions & { expenses: ListedExpense[] }): ReactElement {
  return (
    <>
      <PhoneList expenses={expenses} onEdit={onEdit} />
      <Table expenses={expenses} onEdit={onEdit} onDelete={onDelete} />
    </>
  );
}

export function ExpenseRowsSkeleton(): ReactElement {
  return (
    <div className="space-y-3" data-testid="expenses-skeleton">
      {['first', 'second', 'third', 'fourth', 'fifth', 'sixth'].map((row) => (
        <div key={row} className="flex items-center gap-3 py-1">
          <Skeleton className="h-9 w-9 flex-none rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}
