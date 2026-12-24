import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { useHydrated } from '@tanstack/react-router';
import { submitNewPassword } from '../../server/accounts.functions.ts';
import { Button } from '../ui/button.tsx';
import { FormError } from '../ui/form.tsx';
import { AuthCard, CardLink, PasswordField } from './auth-card.tsx';
import { generalError, typed, useRepeatedPassword } from '../submission.ts';

function LinkExpired(): ReactElement {
  return (
    <AuthCard title="Link Expired" subtitle="This reset link is invalid or has expired">
      <p className="text-sm text-slate-600 dark:text-slate-400 text-center mb-6">
        Reset links expire after 1 hour. Request a new one below.
      </p>
      <CardLink to="/forgot-password" primary>
        Request New Link
      </CardLink>
    </AuthCard>
  );
}

function PasswordUpdated(): ReactElement {
  return (
    <AuthCard title="Password Updated" subtitle="You've been logged out on every device">
      <p className="text-sm text-slate-600 dark:text-slate-400 text-center mb-6">
        Sign in with your new password.
      </p>
      <CardLink to="/login" primary>
        Sign In
      </CardLink>
    </AuthCard>
  );
}

/** `token` comes with the link. A link that no longer works brings none. */
export function ResetPasswordForm({ token }: { token: string | undefined }): ReactElement {
  const hydrated = useHydrated();
  const { mismatch, compare } = useRepeatedPassword();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<'password-reset' | 'link-invalid' | null>(null);

  if (outcome === 'password-reset') {
    return <PasswordUpdated />;
  }
  if (token === undefined || outcome === 'link-invalid') {
    return <LinkExpired />;
  }

  async function reset(linkToken: string, password: string): Promise<void> {
    setPending(true);
    setFailure(null);
    try {
      setOutcome(await submitNewPassword({ data: { token: linkToken, password } }));
    } catch {
      setFailure(generalError);
    }
    setPending(false);
  }

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (compare(event) && token !== undefined) {
      void reset(token, typed(event, 'password'));
    }
  }

  return (
    <AuthCard title="Set New Password" subtitle="Choose a strong password for your account">
      <form
        method="post"
        onSubmit={submit}
        onChange={(event) => {
          compare(event);
        }}
        className="space-y-4"
      >
        <PasswordField
          label="New Password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
        />
        <PasswordField id="confirmPassword" label="Confirm Password" autoComplete="new-password" />

        <FormError message={mismatch} />
        <FormError message={failure} />

        <Button type="submit" className="w-full h-10 mt-2" disabled={!hydrated || pending}>
          {pending ? 'Updating…' : 'Update Password'}
        </Button>
      </form>
    </AuthCard>
  );
}
