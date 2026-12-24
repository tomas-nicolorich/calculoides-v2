// "Create account" from an Invitation's link. The email is the invited one, and
// opening the link confirms it, so there is no confirmation email to wait for.
import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { Link, useHydrated, useNavigate, useRouter } from '@tanstack/react-router';
import { submitInvitationSignup } from '../../server/invitation-answers.functions.ts';
import { AuthCard, AuthFooter, FormField, SignupEnd } from '../auth/auth-card.tsx';
import {
  generalError,
  tooMany,
  typed,
  useClearPasswords,
  useRepeatedPassword,
} from '../auth/submission.ts';

type Outcome = Awaited<ReturnType<typeof submitInvitationSignup>>;

/** What to say when the signup didn't go through and the form stays. */
const failures = {
  ...tooMany,
  'email-not-sent': "We couldn't send the email. Please try again.",
  'try-again': generalError,
};

interface Signup {
  name: string;
  password: string;
}

function useInvitationSignup(token: string) {
  const router = useRouter();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | 'failed' | null>(null);
  const { clearings, clearPasswords } = useClearPasswords();

  async function signUp(signup: Signup): Promise<void> {
    setPending(true);
    setOutcome(null);
    try {
      const result = await submitInvitationSignup({ data: { token, ...signup } });
      if (result === 'logged-in') {
        // Back to the Invitation, which now shows the joining card. Stays pending.
        await navigate({ to: '/invitations/$token', params: { token } });
        return;
      }
      if (result === 'link-dead') {
        await router.invalidate();
        return;
      }
      if (result in tooMany) {
        clearPasswords();
      }
      setOutcome(result);
    } catch {
      setOutcome('failed');
    }
    setPending(false);
  }

  return { signUp, pending, outcome, clearings };
}

/** What a taken email is told, the same words as any signup. */
function CheckYourEmail({ token, email }: { token: string; email: string }): ReactElement {
  return (
    <AuthCard title="Check your email" subtitle={`We've sent an email to ${email}.`}>
      <Link
        to="/invitations/$token"
        params={{ token }}
        search={{ form: 'login' }}
        className="block w-full text-center rounded-md h-10 leading-10 border border-slate-200 dark:border-slate-800 font-medium"
      >
        Back to Login
      </Link>
    </AuthCard>
  );
}

export function InvitationSignup({
  token,
  groupName,
  email,
}: {
  token: string;
  groupName: string;
  email: string;
}): ReactElement {
  const hydrated = useHydrated();
  const { mismatch, compare } = useRepeatedPassword();
  const { signUp, pending, outcome, clearings } = useInvitationSignup(token);

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (compare(event)) {
      void signUp({ name: typed(event, 'name'), password: typed(event, 'password') });
    }
  }

  if (outcome === 'check-email') {
    return <CheckYourEmail token={token} email={email} />;
  }
  let failure: string | null = null;
  if (outcome === 'failed') {
    failure = generalError;
  } else if (outcome !== null && outcome !== 'logged-in' && outcome !== 'link-dead') {
    failure = failures[outcome];
  }

  return (
    <AuthCard title="Create an Account" subtitle={`Join ${groupName}`}>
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
          value={email}
          readOnly
          autoComplete="email"
        />
        <SignupEnd
          clearings={clearings}
          mismatch={mismatch}
          failure={failure}
          disabled={!hydrated || pending}
          pending={pending}
        />

        <AuthFooter>
          Already have an account?{' '}
          <Link
            to="/invitations/$token"
            params={{ token }}
            search={{ form: 'login' }}
            className="text-brand-balance hover:underline font-medium"
          >
            Sign In
          </Link>
        </AuthFooter>
      </form>
    </AuthCard>
  );
}
