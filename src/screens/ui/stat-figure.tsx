import type { ReactElement } from 'react';
import { cn } from './cn.ts';

/** A large amount under its label. */
export function StatFigure({
  label,
  value,
  negative = false,
}: {
  label: string;
  /** Formatted, for example by `formatMoney`. */
  value: string;
  /** Below nothing, so in red. */
  negative?: boolean;
}): ReactElement {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-slate-500 dark:text-slate-400">{label}</span>
      <span
        className={cn(
          'font-mono text-3xl font-semibold leading-[1.1] tracking-tight tabular-nums [overflow-wrap:anywhere]',
          negative ? 'text-brand-expense' : 'text-slate-900 dark:text-white',
        )}
      >
        {value}
      </span>
    </div>
  );
}
