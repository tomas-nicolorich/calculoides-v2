import type { ReactElement, ReactNode } from 'react';
import { cn } from './cn.ts';

interface AlertProps {
  children: ReactNode;
  /** `error` is assertive, `success` is polite. */
  tone?: 'error' | 'success';
  /** An action under the message, for example a retry. */
  action?: { label: string; onClick: () => void; disabled?: boolean };
  /** Adds "Dismiss", for a message that stays until it is closed. */
  onDismiss?: () => void;
}

const toneStyles = {
  error: {
    surface: 'bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900/50',
    text: 'text-red-600 dark:text-red-400',
  },
  success: {
    surface:
      'bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50',
    text: 'text-emerald-600 dark:text-emerald-400',
  },
};

/** The tinted box for a message inside a screen. */
export function Alert({ children, tone = 'error', action, onDismiss }: AlertProps): ReactElement {
  const styles = toneStyles[tone];
  return (
    <div
      role="alert"
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={cn(
        'p-3 rounded-xl text-center transition-all duration-200 ease-out starting:opacity-0 starting:-translate-y-1',
        styles.surface,
      )}
    >
      <div className={cn('text-sm font-medium', styles.text)}>{children}</div>
      {action !== undefined && (
        <button
          type="button"
          onClick={action.onClick}
          disabled={action.disabled}
          className="mt-2 text-sm font-semibold text-brand-balance hover:underline cursor-pointer disabled:cursor-default disabled:opacity-50"
        >
          {action.label}
        </button>
      )}
      {onDismiss !== undefined && (
        <button
          type="button"
          onClick={onDismiss}
          className="mt-2 ml-4 text-sm font-semibold text-slate-500 hover:underline cursor-pointer dark:text-slate-400"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
