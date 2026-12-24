import type { ReactElement, SubmitEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useHydrated } from '@tanstack/react-router';
import { Mail } from 'lucide-react';
import { submitEmailChange } from '../../server/profile.functions.ts';
import { FormField } from '../auth/auth-card.tsx';
import { tooMany, typed, unconfirmedSave } from '../submission.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { FormError } from '../ui/form.tsx';

const messages = {
  ...tooMany,
  'same-email': 'That is already your email.',
};

export function EmailForm({ email }: { email: string }): ReactElement {
  const hydrated = useHydrated();
  const change = useMutation({
    mutationFn: (newEmail: string) => submitEmailChange({ data: { email: newEmail } }),
  });
  // `variables` is the address last asked for.
  const { data: outcome, variables: asked = '', isPending } = change;

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    change.mutate(typed(event, 'email'));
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
      {outcome === 'check-email' && (
        <Alert tone="success">
          Check the new inbox. We&apos;ve sent a link to {asked}. Your email stays {email} until you
          open it.
        </Alert>
      )}
      {outcome === 'email-not-sent' && (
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
