// The parts every auth screen shares: the card, a labelled field and the error line.
import { useState } from 'react';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Card } from '../ui/card.tsx';
import { IconButton } from '../ui/icon-button.tsx';
import { Input } from '../ui/input.tsx';

export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}): ReactElement {
  return (
    <Card className="w-full max-w-md mx-auto">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{title}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>
      </div>
      {children}
    </Card>
  );
}

interface FieldProps extends ComponentProps<'input'> {
  id: string;
  label: string;
  /** A control drawn inside the end of the field. */
  endAdornment?: ReactNode;
}

/**
 * A required field. Forms read it by its `id`, so it keeps what was typed even
 * before the page is interactive.
 */
export function FormField({ id, label, endAdornment, ...props }: FieldProps): ReactElement {
  const padding = endAdornment === undefined ? '' : ' pr-10';
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          name={id}
          required
          className={`bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus-visible:ring-brand-balance${padding}`}
          {...props}
        />
        {endAdornment}
      </div>
    </div>
  );
}

type PasswordFieldProps = Omit<FieldProps, 'id' | 'label' | 'type' | 'endAdornment'> &
  Partial<Pick<FieldProps, 'id' | 'label'>>;

export function PasswordField({
  id = 'password',
  label = 'Password',
  ...props
}: PasswordFieldProps): ReactElement {
  const [visible, setVisible] = useState(false);
  return (
    <FormField
      id={id}
      label={label}
      type={visible ? 'text' : 'password'}
      placeholder="••••••••"
      {...props}
      endAdornment={
        <IconButton
          size="sm"
          hover="neutral"
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          aria-pressed={visible}
          onClick={() => {
            setVisible(!visible);
          }}
          className="absolute right-1 top-1/2 -translate-y-1/2"
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </IconButton>
      }
    />
  );
}

export function FormError({ message }: { message: string | null }): ReactElement | null {
  if (message === null) {
    return null;
  }
  return (
    <p role="alert" className="text-sm text-brand-expense text-center">
      {message}
    </p>
  );
}

export function AuthFooter({ children }: { children: ReactNode }): ReactElement {
  return (
    <div className="text-center text-sm text-slate-500 dark:text-slate-400 mt-4">{children}</div>
  );
}
