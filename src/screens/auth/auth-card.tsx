// The parts every auth screen shares: the card, its fields and its footer.
import { useState } from 'react';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { Card } from '../ui/card.tsx';
import { cn } from '../ui/cn.ts';
import { Field, FormError } from '../ui/form.tsx';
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
  /** An icon drawn inside the start of the field. */
  leadingIcon?: ReactNode;
  /** A control drawn inside the end of the field. */
  endAdornment?: ReactNode;
}

/**
 * A required field. Forms read it by its `id`, so it keeps what was typed even
 * before the page is interactive.
 */
export function FormField({
  id,
  label,
  leadingIcon,
  endAdornment,
  ...props
}: FieldProps): ReactElement {
  const padding = cn(leadingIcon !== undefined && 'pl-10', endAdornment !== undefined && 'pr-10');
  return (
    <Field id={id} label={label}>
      <div className="relative">
        {leadingIcon !== undefined && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
            {leadingIcon}
          </span>
        )}
        <Input
          id={id}
          name={id}
          required
          className={cn(
            'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus-visible:ring-brand-balance',
            padding,
          )}
          {...props}
        />
        {endAdornment}
      </div>
    </Field>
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

/**
 * The end of a signup form: the password twice, what went wrong, and the button.
 * The passwords empty when `clearings` changes.
 */
export function SignupEnd({
  clearings,
  mismatch,
  failure,
  disabled,
  pending,
}: {
  clearings: number;
  mismatch: string | null;
  failure: string | null;
  disabled: boolean;
  pending: boolean;
}): ReactElement {
  return (
    <>
      <PasswordField
        key={`password-${clearings}`}
        autoComplete="new-password"
        minLength={8}
        maxLength={128}
      />
      <PasswordField
        key={`repeated-${clearings}`}
        id="confirmPassword"
        label="Confirm Password"
        autoComplete="new-password"
      />

      <FormError message={mismatch} />
      <FormError message={failure} />

      <Button type="submit" variant="income" className="w-full h-10 mt-6" disabled={disabled}>
        {pending ? 'Creating account…' : 'Sign Up'}
      </Button>
    </>
  );
}

/**
 * The look of a link that stands where a button would: filled, when it is the
 * one thing to do next.
 */
export function linkButton(primary = false): string {
  const look = primary
    ? 'bg-brand-balance text-white font-semibold'
    : 'border border-slate-200 dark:border-slate-800 font-medium';
  return `block w-full text-center rounded-md h-10 leading-10 ${look}`;
}

/** The button under a message that leads on to another screen. */
export function CardLink({
  to,
  primary = false,
  children,
}: {
  to: '/login' | '/forgot-password';
  primary?: boolean;
  children: ReactNode;
}): ReactElement {
  return (
    // A full load, so that nothing of a login that just ended stays in memory.
    <Link to={to} reloadDocument className={linkButton(primary)}>
      {children}
    </Link>
  );
}

export function AuthFooter({ children }: { children: ReactNode }): ReactElement {
  return (
    <div className="text-center text-sm text-slate-500 dark:text-slate-400 mt-4">{children}</div>
  );
}
