// The parts every form shares: a labelled field and the error line.
import type { ReactElement, ReactNode } from 'react';
import { cn } from './cn.ts';

/** A label above its control, which has the `id`. */
export function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      {children}
    </div>
  );
}

export function FormError({
  message,
  className,
}: {
  message: string | null;
  className?: string;
}): ReactElement | null {
  if (message === null) {
    return null;
  }
  return (
    <p role="alert" className={cn('text-sm text-brand-expense text-center', className)}>
      {message}
    </p>
  );
}
