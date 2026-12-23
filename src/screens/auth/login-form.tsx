import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { Link, useHydrated, useNavigate } from '@tanstack/react-router';
import { submitLogin } from '../../server/accounts.functions.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { FormError } from '../ui/form.tsx';
import { AuthCard, AuthFooter, FormField, PasswordField } from './auth-card.tsx';
import {
  generalError,
  retryAction,
  tooMany,
  typed,
  useClearPasswords,
  useResend,
} from './submission.ts';

const messages = {
  ...tooMany,
  'wrong-credentials': 'Incorrect email or password. Double-check and try again.',
  unconfirmed: "Your email isn't confirmed yet. We've sent you a new link.",
  failed: generalError,
};

/** Why the last login was refused. */
type Refusal = keyof typeof messages | { notSentTo: string } | null;

export function LoginForm(): ReactElement {
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [refusal, setRefusal] = useState<Refusal>(null);
  const { resending, error: resendError, forgetError, resend } = useResend();
  const { clearings, clearPasswords } = useClearPasswords();

  async function logIn(email: string, password: string): Promise<void> {
    setPending(true);
    setRefusal(null);
    forgetError();
    try {
      const outcome = await submitLogin({ data: { email, password } });
      if (outcome === 'logged-in') {
        // Stays pending: resetting the button here would leave no sign of
        // progress while Groups loads.
        await navigate({ to: '/groups' });
        return;
      }
      if (outcome in tooMany) {
        clearPasswords();
      }
      setRefusal(outcome === 'unconfirmed-email-not-sent' ? { notSentTo: email } : outcome);
    } catch {
      setRefusal('failed');
    }
    setPending(false);
  }

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    void logIn(typed(event, 'email'), typed(event, 'password'));
  }

  const notSentTo = refusal !== null && typeof refusal === 'object' ? refusal.notSentTo : null;

  return (
    <AuthCard title="Sign In" subtitle="Access your group budget overview">
      <form method="post" onSubmit={submit} className="space-y-4">
        <FormField
          id="email"
          label="Email"
          type="email"
          placeholder="name@example.com"
          autoComplete="email"
          autoFocus
        />
        <PasswordField key={clearings} autoComplete="current-password" />

        <FormError message={typeof refusal === 'string' ? messages[refusal] : null} />
        {notSentTo !== null && (
          <Alert
            action={retryAction(resending, () => {
              void resend(
                notSentTo,
                () => {
                  setRefusal('unconfirmed');
                },
                clearPasswords,
              );
            })}
          >
            Your email isn&apos;t confirmed yet, and we couldn&apos;t send you a new link.
          </Alert>
        )}
        <FormError message={resendError} />

        <Button
          type="submit"
          variant="cta"
          className="w-full h-10 mt-6"
          disabled={!hydrated || pending}
        >
          {pending ? 'Signing in…' : 'Sign In'}
        </Button>

        <AuthFooter>
          Don&apos;t have an account?{' '}
          <Link to="/signup" className="text-brand-balance hover:underline font-medium">
            Sign Up
          </Link>
        </AuthFooter>
      </form>
    </AuthCard>
  );
}
