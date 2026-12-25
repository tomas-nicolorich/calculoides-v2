// The top of a list of records: its title, the month it lists, Reload, and the
// screen's own actions.
import type { ReactElement, ReactNode } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { groupQuery } from '../groups/queries.ts';
import { MonthSelector } from '../month/month-selector.tsx';
import { Button } from '../ui/button.tsx';
import { ReloadButton } from '../ui/reload-button.tsx';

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
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <MonthSelector
          months={months}
          selected={month}
          onSelect={onSelectMonth}
          instead={isDated ? 'By date' : undefined}
        />
        <ReloadButton queryKey={groupQuery(groupId).queryKey} />
        {children}
      </div>
    </header>
  );
}
