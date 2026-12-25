import type { ReactElement } from 'react';
import { formatPercentage } from '../../money/money.ts';
import { memberColour } from './avatar.tsx';
import { cn } from './cn.ts';

interface BarMember {
  id: string;
  name: string;
  /** Of the whole. */
  percentage: number;
  /** Formatted. */
  amount: string;
}

/**
 * One bar split between the Members, and under it each one's amount and percentage.
 * Their order gives each their colour.
 */
export function MemberBar({ members }: { members: BarMember[] }): ReactElement {
  return (
    <div className="flex flex-col gap-4">
      <div
        aria-hidden="true"
        className="flex h-4 w-full overflow-hidden rounded-full border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800"
      >
        {members.map((member, index) => (
          <div
            key={member.id}
            // A Member at 0% has no part of the bar, and so no divider either.
            className={cn(
              'h-full border-card last:border-r-0',
              member.percentage > 0 && 'border-r-2',
            )}
            style={{ width: `${member.percentage}%`, background: memberColour(index) }}
          />
        ))}
      </div>
      <ul className="flex flex-col gap-3">
        {members.map((member, index) => (
          <li key={member.id} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
              <span
                aria-hidden="true"
                className="h-3 w-3 flex-none rounded-full"
                style={{ background: memberColour(index) }}
              />
              <span className="[overflow-wrap:anywhere]">{member.name}</span>
            </span>
            <span className="flex-none">
              <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {member.amount}
              </span>
              <span className="ml-2 font-mono text-slate-400 dark:text-slate-500">
                ({formatPercentage(member.percentage)})
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
