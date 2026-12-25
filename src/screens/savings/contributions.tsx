// What each Member saves toward one Savings Goal each month.
import type { ReactElement, ReactNode } from 'react';
import { membersOverCeiling } from '../../calculations/savings.ts';
import { formatMoney, formatPercentage } from '../../money/money.ts';
import type { Budget } from '../month/queries.ts';
import { Avatar } from '../ui/avatar.tsx';
import type { ContributionRow } from './goal-view.ts';
import { OverBalance } from './over-balance.tsx';

/** For a ghost button that stays blue, in both themes and under the pointer. */
export const blueGhostClass =
  'text-brand-balance hover:text-brand-balance hover:bg-brand-balance/10 dark:text-brand-balance dark:hover:text-brand-balance dark:hover:bg-brand-balance/20';

/** A row's amount, marked if the Member set it. */
export function Amount({ amount, isCustomised }: ContributionRow): ReactElement {
  return (
    <span className="flex flex-none items-center gap-2">
      {isCustomised && (
        <span title="Customised Contribution" className="h-1.5 w-1.5 rounded-full bg-brand-balance">
          <span className="sr-only">Customised Contribution</span>
        </span>
      )}
      <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
        {formatMoney(amount)}
      </span>
    </span>
  );
}

export function Contributions<Row extends ContributionRow>({
  goalName,
  view: { rows, total, contributions },
  others,
  budget,
  currentMonth,
  action,
  renderAmount,
  children,
}: {
  goalName: string;
  /** The goal's figures, as saved or as Adjust has them. */
  view: { rows: Row[]; total: number; contributions: ReadonlyMap<string, number> };
  /** The Contributions to each other goal, as saved. */
  others: ReadonlyMap<string, number>[];
  /** The Current Period, whose Remaining Balances are the ceiling. */
  budget: Budget;
  currentMonth: string;
  /** Beside the heading. */
  action?: ReactNode;
  renderAmount: (row: Row) => ReactNode;
  /** Under the rows. */
  children?: ReactNode;
}): ReactElement {
  // Who saves more across all goals than their Remaining Balance.
  const over = membersOverCeiling([...others, contributions], budget);

  return (
    <section aria-label={`Contributions to ${goalName}`} className="space-y-2">
      <div className="flex min-h-8 items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
        <h4 className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          Monthly Contributions ·{' '}
          <span className="font-mono normal-case tracking-normal tabular-nums">
            {formatMoney(total)}/mo
          </span>
        </h4>
        {action}
      </div>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li
            key={row.member.id}
            className="flex items-center justify-between gap-2 rounded-md bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800"
          >
            <span className="flex min-w-0 flex-wrap items-center gap-2">
              <Avatar name={row.member.name} colorIndex={row.colorIndex} />
              {/* The circle's initials stand for the name on phones. */}
              <span className="truncate font-medium text-slate-700 max-sm:sr-only dark:text-slate-300">
                {row.member.name}
              </span>
              <span className="flex-none text-xs font-semibold text-slate-400 dark:text-slate-500">
                {formatPercentage(row.percentage)}
              </span>
              {over.has(row.member.id) && (
                <OverBalance name={row.member.name} month={currentMonth} />
              )}
            </span>
            {renderAmount(row)}
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}
