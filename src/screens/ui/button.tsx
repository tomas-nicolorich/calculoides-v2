import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { cn } from './cn.ts';

type ButtonVariant = 'balance' | 'income' | 'expense' | 'transfer' | 'cta' | 'outline' | 'ghost';

interface ButtonProps extends ComponentProps<'button'> {
  /** Semantic money colour. `balance` is the primary (blue) action. */
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  /** Rendered before the label, for example a Lucide icon. */
  leadingIcon?: ReactNode;
  /** Rendered after the label. */
  trailingIcon?: ReactNode;
}

const variants: Record<ButtonVariant, string> = {
  balance: 'bg-brand-balance text-white hover:bg-[#2f73e0]',
  income: 'bg-brand-income text-white hover:bg-[#0ea271]',
  // Darker than brand-expense, so that white text clears WCAG AA.
  expense: 'bg-[#dc2626] text-white hover:bg-[#c11f1f]',
  transfer: 'bg-brand-transfer text-white hover:bg-[#e0900a]',
  // The main action of a screen: brand glow and lift. One per screen.
  cta: 'bg-brand-balance text-white rounded-2xl shadow-[var(--glow-balance)] hover:scale-[1.02]',
  outline:
    'bg-card text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-700',
  ghost:
    'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100',
};

const sizes = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-4 text-sm',
  lg: 'h-11 px-7 text-base rounded-xl',
};

/** How a button looks, for a link that has to look like one. */
export function buttonClass({
  variant = 'balance',
  size = 'md',
  className,
}: Pick<ButtonProps, 'variant' | 'size' | 'className'>): string {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-md border border-transparent font-semibold whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-balance focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]',
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({
  className,
  variant,
  size,
  leadingIcon,
  trailingIcon,
  children,
  ...props
}: ButtonProps): ReactElement {
  return (
    <button
      // A form's submit button says so, with `type="submit"`.
      type="button"
      className={buttonClass({ variant, size, className })}
      {...props}
    >
      {leadingIcon}
      {children}
      {trailingIcon}
    </button>
  );
}
