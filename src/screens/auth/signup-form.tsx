import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { Link, useHydrated } from '@tanstack/react-router';
import { submitSignup } from '../../server/accounts.functions.ts';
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

/** The account that was just created, and whether its email left. */
interface SignedUp {
  email: string;
  sent: boolean;
}

function BackToLogin(): ReactElement {
  return (
    <Link
      to="/login"
      className="block w-full text-center rounded-md border border-slate-200 dark:border-slate-800 h-10 leading-10 font-medium"
    >
      Back to Login
    </Link>
  );
}

function CheckYourEmail({ email }: { email: string }): ReactElement {
  return (
    <AuthCard title="Check your email" subtitle={`We've sent a confirmation link to ${email}.`}>
      <BackToLogin />
    </AuthCard>
  );
}

function EmailNotSent({ email, onSent }: { email: string; onSent: () => void }): ReactElement {
  const { resending, error, resend } = useResend();
  return (
    <AuthCard
      title="We couldn't send the email"
      subtitle={`Your account is waiting for the confirmation link to ${email}.`}
    >
      <div className="space-y-4">
        <Alert action={retryAction(resending, () => void resend(email, onSent))}>
          The confirmation email couldn&apos;t be sent.
        </Alert>
        <FormError message={error} />
        <BackToLogin />
      </div>
    </AuthCard>
  );
}

/** Whether the second password differs. An empty one is not a mistake yet. */
function passwordsDiffer(event: { currentTarget: HTMLFormElement }): boolean {
  const repeated = typed(event, 'confirmPassword');
  return repeated !== '' && repeated !== typed(event, 'password');
}

export function SignupForm(): ReactElement {
  const hydrated = useHydrated();
  const [mismatch, setMismatch] = useState(false);
  const [pending, setPending] = useState(false);
  /** Why the last signup didn't go through. */
  const [failure, setFailure] = useState<string | null>(null);
  const [signedUp, setSignedUp] = useState<SignedUp | null>(null);
  const { clearings, clearPasswords } = useClearPasswords();

  async function signUp(data: { name: string; email: string; password: string }): Promise<void> {
    setPending(true);
    setFailure(null);
    try {
      const outcome = await submitSignup({ data });
      if (outcome === 'check-email' || outcome === 'email-not-sent') {
        setSignedUp({ email: data.email, sent: outcome === 'check-email' });
      } else {
        clearPasswords();
        setFailure(tooMany[outcome]);
      }
    } catch {
      setFailure(generalError);
    }
    setPending(false);
  }

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    // Checked again here, because the fields may have been filled before the page was interactive.
    const differ = passwordsDiffer(event);
    setMismatch(differ);
    if (differ) {
      return;
    }
    void signUp({
      name: typed(event, 'name'),
      email: typed(event, 'email'),
      password: typed(event, 'password'),
    });
  }

  if (signedUp !== null) {
    const { email, sent } = signedUp;
    return sent ? (
      <CheckYourEmail email={email} />
    ) : (
      <EmailNotSent
        email={email}
        onSent={() => {
          setSignedUp({ email, sent: true });
        }}
      />
    );
  }

  return (
    <AuthCard title="Create an Account" subtitle="Start managing your group budget">
      <form
        method="post"
        onSubmit={submit}
        onChange={(event) => {
          setMismatch(passwordsDiffer(event));
        }}
        className="space-y-4"
      >
        <FormField id="name" label="Name" type="text" placeholder="Your name" autoComplete="name" />
        <FormField
          id="email"
          label="Email"
          type="email"
          placeholder="name@example.com"
          autoComplete="email"
        />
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

        <FormError message={mismatch ? 'Passwords do not match' : null} />
        <FormError message={failure} />

        <Button
          type="submit"
          variant="income"
          className="w-full h-10 mt-6"
          disabled={!hydrated || pending}
        >
          {pending ? 'Creating account…' : 'Sign Up'}
        </Button>

        <AuthFooter>
          Already have an account?{' '}
          <Link to="/login" className="text-brand-balance hover:underline font-medium">
            Sign In
          </Link>
        </AuthFooter>
      </form>
    </AuthCard>
  );
}
