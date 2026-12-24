import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { Link, useHydrated, useNavigate } from '@tanstack/react-router';
import { submitLogin } from '../../server/accounts.functions.ts';
import { Button } from '../ui/button.tsx';
import { FormError } from '../ui/form.tsx';
import { AuthCard, AuthFooter, FormField, PasswordField } from './auth-card.tsx';
import { generalError, tooMany, typed, useClearPasswords } from '../submission.ts';
import { pathAfterLogin } from './return-to.ts';

const messages = {
  ...tooMany,
  // One message for both, so that it never shows which emails have accounts.
  'wrong-credentials':
    "Incorrect email or password, or the email isn't confirmed yet. Check your inbox.",
  failed: generalError,
};

const signUpPage = (
  <Link to="/signup" className="text-brand-balance hover:underline font-medium">
    Sign Up
  </Link>
);

/**
 * `next` is the screen to return to: after a login that expired, or to an
 * Invitation, which also fills in `email` and has its own way to sign up.
 */
export function LoginForm({
  next,
  email: filledIn,
  signUp = signUpPage,
}: {
  next: string | undefined;
  email?: string;
  signUp?: ReactElement;
}): ReactElement {
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  /** Why the last login was refused. */
  const [refusal, setRefusal] = useState<keyof typeof messages | null>(null);
  const { clearings, clearPasswords } = useClearPasswords();

  async function logIn(email: string, password: string): Promise<void> {
    setPending(true);
    setRefusal(null);
    try {
      const outcome = await submitLogin({ data: { email, password } });
      if (outcome === 'logged-in') {
        // Stays pending: resetting the button here would leave no sign of
        // progress while the next screen loads.
        await navigate({ href: pathAfterLogin(next) });
        return;
      }
      if (outcome in tooMany) {
        clearPasswords();
      }
      setRefusal(outcome);
    } catch {
      setRefusal('failed');
    }
    setPending(false);
  }

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    void logIn(typed(event, 'email'), typed(event, 'password'));
  }

  return (
    <AuthCard title="Sign In" subtitle="Access your group budget overview">
      <form method="post" onSubmit={submit} className="space-y-4">
        <FormField
          id="email"
          label="Email"
          type="email"
          placeholder="name@example.com"
          autoComplete="email"
          defaultValue={filledIn}
          autoFocus
        />
        <PasswordField key={clearings} autoComplete="current-password" />

        <div className="flex items-center justify-end">
          <Link
            to="/forgot-password"
            className="text-sm text-brand-balance hover:underline font-medium"
          >
            Forgot password?
          </Link>
        </div>

        <FormError message={refusal === null ? null : messages[refusal]} />

        <Button
          type="submit"
          variant="cta"
          className="w-full h-10 mt-6"
          disabled={!hydrated || pending}
        >
          {pending ? 'Signing in…' : 'Sign In'}
        </Button>

        <AuthFooter>Don&apos;t have an account? {signUp}</AuthFooter>
      </form>
    </AuthCard>
  );
}
