import type { ReactElement, SubmitEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useHydrated } from '@tanstack/react-router';
import { Mail } from 'lucide-react';
import { submitEmailChange } from '../../server/profile.functions.ts';
import { FormField, PasswordField } from '../auth/auth-card.tsx';
import { tooMany, typed, unconfirmedSave, useClearPasswords } from '../submission.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { FormError } from '../ui/form.tsx';

const messages = {
  ...tooMany,
  'same-email': 'That is already your email.',
  'wrong-password': 'Password is incorrect.',
};

export function EmailForm({ email }: { email: string }): ReactElement {
  const hydrated = useHydrated();
  const { clearings, clearPasswords } = useClearPasswords();
  const change = useMutation({
    mutationFn: (data: { email: string; currentPassword: string }) => submitEmailChange({ data }),
    onSuccess: (outcome) => {
      if (outcome === 'check-email') {
        clearPasswords();
      }
    },
  });
  // `variables` is what was last sent.
  const { data: outcome, variables: asked, isPending } = change;

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    change.mutate({
      email: typed(event, 'email'),
      currentPassword: typed(event, 'emailPassword'),
    });
  }

  let failure = change.isError ? unconfirmedSave : null;
  if (outcome !== undefined && outcome !== 'check-email' && outcome !== 'email-not-sent') {
    failure = messages[outcome];
  }

  return (
    <form
      method="post"
      onSubmit={submit}
      onChange={() => {
        change.reset();
      }}
      className="space-y-4"
    >
      <FormField
        id="email"
        label="Email"
        type="email"
        // A new key after the change shows the new email.
        key={email}
        defaultValue={email}
        autoComplete="email"
        readOnly={isPending}
        leadingIcon={<Mail size={18} aria-hidden="true" />}
      />
      <PasswordField
        key={`password-${clearings}`}
        id="emailPassword"
        label="Your Password"
        autoComplete="current-password"
        readOnly={isPending}
      />
      {outcome === 'check-email' && (
        <Alert tone="success">
          Check the new inbox. We&apos;ve sent a link to {asked?.email}. Your email stays {email}{' '}
          until you open it.
        </Alert>
      )}
      {outcome === 'email-not-sent' && asked !== undefined && (
        <Alert
          action={{
            label: isPending ? 'Sending…' : 'Try again',
            onClick: () => {
              change.mutate(asked);
            },
            disabled: isPending,
          }}
        >
          The email couldn&apos;t be sent.
        </Alert>
      )}
      <FormError message={failure} />
      <Button type="submit" variant="outline" className="w-full" disabled={!hydrated || isPending}>
        {isPending ? 'Sending…' : 'Change Email'}
      </Button>
    </form>
  );
}
