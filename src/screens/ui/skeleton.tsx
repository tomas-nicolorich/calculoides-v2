import type { ComponentProps, ReactElement } from 'react';
import { cn } from './cn.ts';

/** A pulsing bar. Compose several into the shape of what is loading. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>): ReactElement {
  return (
    <div
      className={cn('animate-pulse rounded-md bg-slate-200 dark:bg-slate-800', className)}
      {...props}
    />
  );
}
