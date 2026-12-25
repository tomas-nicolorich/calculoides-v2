// The link from a category on the dashboard to its Expenses of the month.
import type { ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import { Receipt } from 'lucide-react';

export function SeeExpenses({
  groupId,
  category,
}: {
  groupId: string;
  category: { id: string; name: string };
}): ReactElement {
  return (
    <Link
      to="/expenses/$groupId"
      params={{ groupId }}
      search={(previous) => ({ month: previous.month, category: category.id })}
      aria-label={`See expenses in ${category.name}`}
      className="inline-flex h-8 items-center gap-2 rounded-md px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-balance dark:text-slate-200 dark:hover:bg-slate-800/50"
    >
      <Receipt size={14} aria-hidden="true" />
      See expenses
    </Link>
  );
}
