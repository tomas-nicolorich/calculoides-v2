// What each Member saves toward one Savings Goal each month.
import type { ReactElement } from 'react';
import { formatMoney, formatPercentage } from '../../money/money.ts';
import { Avatar } from '../ui/avatar.tsx';
import type { ContributionRow } from './goal-view.ts';

export function Contributions({
  goalName,
  rows,
  total,
}: {
  goalName: string;
  rows: ContributionRow[];
  total: number;
}): ReactElement {
  return (
    <section aria-label={`Contributions to ${goalName}`} className="space-y-2">
      <h4 className="border-b border-slate-100 pb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500 dark:border-slate-800 dark:text-slate-400">
        Monthly Contributions ·{' '}
        <span className="font-mono normal-case tracking-normal tabular-nums">
          {formatMoney(total)}/mo
        </span>
      </h4>
      <ul className="space-y-2">
        {rows.map(({ member, colorIndex, percentage, amount }) => (
          <li
            key={member.id}
            className="flex items-center justify-between gap-2 rounded-md bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Avatar name={member.name} colorIndex={colorIndex} />
              {/* The circle's initials stand for the name on phones. */}
              <span className="truncate font-medium text-slate-700 max-sm:sr-only dark:text-slate-300">
                {member.name}
              </span>
              <span className="flex-none text-xs font-semibold text-slate-400 dark:text-slate-500">
                {formatPercentage(percentage)}
              </span>
            </span>
            <span className="flex-none font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatMoney(amount)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
