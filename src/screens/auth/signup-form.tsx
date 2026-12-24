import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { Link, useHydrated } from '@tanstack/react-router';
import { submitSignup } from '../../server/accounts.functions.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { FormError } from '../ui/form.tsx';
import { AuthCard, AuthFooter, CardLink, FormField, PasswordField } from './auth-card.tsx';
import {
  generalError,
  tooMany,
  typed,
  useClearPasswords,
  useRepeatedPassword,
} from './submission.ts';

interface Signup {
  name: string;
  email: string;
  password: string;
}

/** The signup that went through, and whether its email left. */
interface SignedUp {
  signup: Signup;
  sent: boolean;
}

function CheckYourEmail({ email }: { email: string }): ReactElement {
  return (
    <AuthCard title="Check your email" subtitle={`We've sent a confirmation link to ${email}.`}>
      <CardLink to="/login">Back to Login</CardLink>
    </AuthCard>
  );
}

/**
 * "Try again" signs up once more, which sends the email this address needs and
 * says truly whether it left, the same for every address.
 */
function EmailNotSent({ signup, onSent }: { signup: Signup; onSent: () => void }): ReactElement {
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function resend(): Promise<void> {
    setResending(true);
    setError(null);
    try {
      // While the email still can't be sent, the message and its "Try again" stay.
      const outcome = await submitSignup({ data: { ...signup, again: true } });
      if (outcome === 'check-email') {
        onSent();
      } else if (outcome !== 'email-not-sent') {
        setError(tooMany[outcome]);
      }
    } catch {
      setError(generalError);
    }
    setResending(false);
  }

  return (
    <AuthCard
      title="We couldn't send the email"
      subtitle={`Your account is waiting for the confirmation link to ${signup.email}.`}
    >
      <div className="space-y-4">
        <Alert
          action={{
            label: resending ? 'Sending…' : 'Try again',
            onClick: () => void resend(),
            disabled: resending,
          }}
        >
          The confirmation email couldn&apos;t be sent.
        </Alert>
        <FormError message={error} />
        <CardLink to="/login">Back to Login</CardLink>
      </div>
    </AuthCard>
  );
}

export function SignupForm(): ReactElement {
  const hydrated = useHydrated();
  const { mismatch, compare } = useRepeatedPassword();
  const [pending, setPending] = useState(false);
  /** Why the last signup didn't go through. */
  const [failure, setFailure] = useState<string | null>(null);
  const [signedUp, setSignedUp] = useState<SignedUp | null>(null);
  const { clearings, clearPasswords } = useClearPasswords();

  async function signUp(signup: Signup): Promise<void> {
    setPending(true);
    setFailure(null);
    try {
      const outcome = await submitSignup({ data: signup });
      if (outcome === 'check-email' || outcome === 'email-not-sent') {
        setSignedUp({ signup, sent: outcome === 'check-email' });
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
    if (!compare(event)) {
      return;
    }
    void signUp({
      name: typed(event, 'name'),
      email: typed(event, 'email'),
      password: typed(event, 'password'),
    });
  }

  if (signedUp !== null) {
    const { signup, sent } = signedUp;
    return sent ? (
      <CheckYourEmail email={signup.email} />
    ) : (
      <EmailNotSent
        signup={signup}
        onSent={() => {
          setSignedUp({ signup, sent: true });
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
          compare(event);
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

        <FormError message={mismatch} />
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
