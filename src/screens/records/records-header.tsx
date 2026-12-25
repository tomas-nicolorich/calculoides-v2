// The top of a list of records: on phones the switch between the two lists, then
// its title, the month it lists, Reload, and the screen's own actions.
import type { ReactElement, ReactNode } from 'react';
import { useMatchRoute, useNavigate } from '@tanstack/react-router';
import { SlidersHorizontal } from 'lucide-react';
import { groupQuery } from '../groups/queries.ts';
import { keepMonth } from '../month/month-search.ts';
import { MonthSelector } from '../month/month-selector.tsx';
import { Button } from '../ui/button.tsx';
import { cn } from '../ui/cn.ts';
import { ReloadButton } from '../ui/reload-button.tsx';

const lists = [
  { label: 'Expenses', to: '/expenses/$groupId' },
  { label: 'Transfers', to: '/transfers/$groupId' },
] as const;

/**
 * Between Expenses and Transfers on phones, where both are under the Records
 * tab. CSS hides it on desktop, where the sidebar has a row for each.
 */
function RecordsSwitch({ groupId }: { groupId: string }): ReactElement {
  const matchRoute = useMatchRoute();
  const navigate = useNavigate();
  return (
    <fieldset
      aria-label="Records"
      className="grid grid-cols-2 rounded-xl bg-slate-200/70 p-1 md:hidden dark:bg-slate-800"
    >
      {lists.map(({ label, to }) => {
        const shown = matchRoute({ to }) !== false;
        return (
          <button
            key={to}
            type="button"
            aria-pressed={shown}
            onClick={() => {
              void navigate({ to, params: { groupId }, search: keepMonth });
            }}
            className={cn(
              'cursor-pointer rounded-lg py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-balance',
              shown
                ? 'bg-card text-slate-900 shadow-sm dark:text-white'
                : 'text-slate-500 dark:text-slate-400',
            )}
          >
            {label}
          </button>
        );
      })}
    </fieldset>
  );
}

export function FiltersButton({
  open,
  active,
  onClick,
}: {
  open: boolean;
  /** How many filters are on. */
  active: number;
  onClick: () => void;
}): ReactElement {
  return (
    <Button
      variant="outline"
      aria-expanded={open}
      leadingIcon={<SlidersHorizontal size={16} aria-hidden="true" />}
      onClick={onClick}
    >
      {open ? 'Hide Filters' : 'Filters'}
      {active > 0 && ` (${active})`}
    </Button>
  );
}

export function RecordsHeader({
  title,
  subtitle,
  groupId,
  months,
  month,
  isDated,
  onSelectMonth,
  children,
}: {
  title: string;
  subtitle: string;
  groupId: string;
  /** The Group's months, oldest first. Missing until they are loaded. */
  months: readonly string[] | undefined;
  month: string;
  /** Dates decide what is listed, and the month selector says so. */
  isDated: boolean;
  onSelectMonth: (month: string) => void;
  /** The screen's actions. */
  children: ReactNode;
}): ReactElement {
  return (
    <>
      <RecordsSwitch groupId={groupId} />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthSelector
            groupId={groupId}
            months={months}
            selected={month}
            onSelect={onSelectMonth}
            instead={isDated ? 'By date' : undefined}
          />
          <ReloadButton queryKey={groupQuery(groupId).queryKey} />
          {children}
        </div>
      </header>
    </>
  );
}
