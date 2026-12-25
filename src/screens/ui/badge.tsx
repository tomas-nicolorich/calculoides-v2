import type { ReactElement, ReactNode } from 'react';
import { cn } from './cn.ts';

type BadgeTone = 'balance' | 'income' | 'expense' | 'transfer' | 'neutral';

const tones: Record<BadgeTone, string> = {
  balance: 'bg-brand-balance/10 text-brand-balance border-brand-balance/20',
  income: 'bg-brand-income/10 text-emerald-700 dark:text-emerald-400 border-brand-income/20',
  expense: 'bg-brand-expense/10 text-brand-expense border-brand-expense/20',
  transfer: 'bg-brand-transfer/10 text-brand-transfer border-brand-transfer/20',
  neutral:
    'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
};

/** A small status pill. */
export function Badge({
  tone = 'neutral',
  uppercase = false,
  children,
}: {
  tone?: BadgeTone;
  /** For a status. */
  uppercase?: boolean;
  children: ReactNode;
}): ReactElement {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-[3px] text-[0.6875rem] font-semibold leading-none tracking-wide whitespace-nowrap',
        uppercase && 'uppercase',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}
