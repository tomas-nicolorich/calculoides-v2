import type { ComponentProps, ReactElement } from 'react';
import { cn } from './cn.ts';

type InputProps = Omit<ComponentProps<'input'>, 'prefix'> & { prefix?: string };

export function Input({ className, prefix, ...props }: InputProps): ReactElement {
  const hasPrefix = prefix !== undefined && prefix !== '';
  const input = (
    <input
      className={cn(
        'flex h-9 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700 px-3 text-sm shadow-xs transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-balance focus:ring-1 focus:ring-brand-balance disabled:cursor-not-allowed disabled:opacity-60',
        hasPrefix && 'pl-6',
        className,
      )}
      {...props}
    />
  );

  if (!hasPrefix) {
    return input;
  }

  return (
    <div className="relative flex items-center">
      <span className="absolute left-3 text-slate-400 dark:text-slate-500 text-sm pointer-events-none">
        {prefix}
      </span>
      {input}
    </div>
  );
}
