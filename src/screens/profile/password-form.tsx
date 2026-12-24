import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useHydrated } from '@tanstack/react-router';
import { submitPasswordChange } from '../../server/profile.functions.ts';
import { PasswordField } from '../auth/auth-card.tsx';
import { generalError, tooMany, typed, useClearPasswords } from '../auth/submission.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { FormError } from '../ui/form.tsx';

const messages = {
  ...tooMany,
  'wrong-password': 'Current password is incorrect.',
};

export function PasswordForm(): ReactElement {
  const hydrated = useHydrated();
  const [mismatch, setMismatch] = useState(false);
  const { clearings, clearPasswords } = useClearPasswords();
  const change = useMutation({
    mutationFn: (data: { currentPassword: string; newPassword: string }) =>
      submitPasswordChange({ data }),
    onSuccess: (outcome) => {
      if (outcome !== 'wrong-password') {
        clearPasswords();
      }
    },
  });

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const newPassword = typed(event, 'newPassword');
    const differ = typed(event, 'confirmPassword') !== newPassword;
    setMismatch(differ);
    if (!differ) {
      change.mutate({ currentPassword: typed(event, 'currentPassword'), newPassword });
    }
  }

  let failure = change.isError ? generalError : null;
  if (change.data !== undefined && change.data !== 'changed') {
    failure = messages[change.data];
  }
  if (mismatch) {
    failure = "New passwords don't match.";
  }

  return (
    <form
      method="post"
      onSubmit={submit}
      onChange={() => {
        setMismatch(false);
        change.reset();
      }}
      className="space-y-4"
    >
      <PasswordField
        key={`current-${clearings}`}
        id="currentPassword"
        label="Current Password"
        autoComplete="current-password"
        readOnly={change.isPending}
      />
      <div className="space-y-2">
        <PasswordField
          key={`new-${clearings}`}
          id="newPassword"
          label="New Password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          aria-describedby="password-rule"
          readOnly={change.isPending}
        />
        <p id="password-rule" className="text-xs text-slate-500 dark:text-slate-400">
          At least 8 characters.
        </p>
      </div>
      <PasswordField
        key={`repeated-${clearings}`}
        id="confirmPassword"
        label="Confirm New Password"
        autoComplete="new-password"
        readOnly={change.isPending}
      />
      {change.data === 'changed' && <Alert tone="success">Password changed</Alert>}
      <FormError message={failure} />
      <Button type="submit" className="w-full" disabled={!hydrated || change.isPending}>
        {change.isPending ? 'Changing…' : 'Change Password'}
      </Button>
    </form>
  );
}
