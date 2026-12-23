import type { ComponentProps, ReactElement } from 'react';
import { cn } from './cn.ts';

type CardAccent = 'income' | 'balance' | 'expense' | 'transfer' | 'category';

interface CardProps extends ComponentProps<'div'> {
  /** Optional heading above the body. */
  title?: string;
  /** Coloured edge in a money colour. */
  accent?: CardAccent;
  /** Which edge the accent sits on. */
  accentSide?: 'left' | 'top';
  /** Lift on hover, for clickable cards. */
  hover?: boolean;
}

export function Card({
  title,
  accent,
  accentSide = 'left',
  hover = false,
  className,
  style,
  children,
  ...props
}: CardProps): ReactElement {
  // An inline style, so that it wins over the card's 1px border on one edge.
  const accentColor = accent === undefined ? undefined : `var(--color-brand-${accent})`;
  const edge =
    accentSide === 'top'
      ? { borderTopWidth: '3px', borderTopColor: accentColor }
      : { borderLeftWidth: '3px', borderLeftColor: accentColor };

  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-200 dark:border-slate-800 bg-card text-card-foreground p-6 shadow-sm transition-all duration-200',
        hover && 'hover:shadow-md',
        className,
      )}
      style={{ ...(accent === undefined ? {} : edge), ...style }}
      {...props}
    >
      {title !== undefined && (
        <h3 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white mb-4">
          {title}
        </h3>
      )}
      {children}
    </div>
  );
}
