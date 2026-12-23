import type { ReactElement } from 'react';
import { cn } from './cn.ts';

const sizes = { sm: 'h-6 w-6', md: 'h-8 w-8', lg: 'h-12 w-12' };
const ring = 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))';

/** The loading ring, for places whose shape isn't known yet. */
export function Spinner({
  size = 'md',
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}): ReactElement {
  return (
    // An <output> has the `status` role.
    <output
      aria-label="Loading"
      className={cn('inline-block animate-spin rounded-full', sizes[size], className)}
      style={{
        background: 'conic-gradient(from 0deg, transparent 0%, var(--color-brand-balance) 100%)',
        WebkitMask: ring,
        mask: ring,
      }}
    />
  );
}
