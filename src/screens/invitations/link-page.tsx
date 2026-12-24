// The page behind an Invitation's link, by who is looking at it.
import type { ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import type { fetchInvitationLink } from '../../server/invitation-answers.functions.ts';
import { AuthCard } from '../auth/auth-card.tsx';
import { LoginForm } from '../auth/login-form.tsx';
import { DeadLink } from './dead-link.tsx';
import { InvitationSignup } from './invitation-signup.tsx';
import { JoinCard } from './join-card.tsx';
import { OtherEmail } from './other-email.tsx';

type Shown = Awaited<ReturnType<typeof fetchInvitationLink>>;
type LoggedOut = Extract<Shown, { state: 'logged-out' }>;

/** Which of the two forms a logged-out visitor chose. */
export type Form = 'signup' | 'login';

const button = 'block w-full text-center rounded-md h-10 leading-10';

function LoggedOutCard({ token, shown }: { token: string; shown: LoggedOut }): ReactElement {
  return (
    <AuthCard
      title={`Join ${shown.groupName}`}
      subtitle={`${shown.inviter} invited ${shown.email}`}
    >
      <div className="space-y-3">
        <Link
          to="/invitations/$token"
          params={{ token }}
          search={{ form: 'signup' }}
          className={`${button} bg-brand-balance text-white font-semibold`}
        >
          Create account
        </Link>
        <Link
          to="/invitations/$token"
          params={{ token }}
          search={{ form: 'login' }}
          className={`${button} border border-slate-200 dark:border-slate-800 font-medium`}
        >
          Log in
        </Link>
      </div>
    </AuthCard>
  );
}

/** Both buttons lead to a form on this page, so that it is where both return. */
function ForVisitor({
  token,
  form,
  shown,
}: {
  token: string;
  form: Form | undefined;
  shown: LoggedOut;
}): ReactElement {
  if (form === 'signup') {
    return <InvitationSignup token={token} groupName={shown.groupName} email={shown.email} />;
  }
  if (form === 'login') {
    return (
      <LoginForm
        next={`/invitations/${token}`}
        email={shown.email}
        signUp={
          <Link
            to="/invitations/$token"
            params={{ token }}
            search={{ form: 'signup' }}
            className="text-brand-balance hover:underline font-medium"
          >
            Sign Up
          </Link>
        }
      />
    );
  }
  return <LoggedOutCard token={token} shown={shown} />;
}

export function LinkPage({
  token,
  form,
  shown,
}: {
  token: string;
  form: Form | undefined;
  /** The route sends a Member on to the Group before this. */
  shown: Exclude<Shown, { state: 'joined' }>;
}): ReactElement {
  switch (shown.state) {
    case 'dead': {
      return <DeadLink />;
    }
    case 'logged-out': {
      return <ForVisitor token={token} form={form} shown={shown} />;
    }
    case 'other-email': {
      return (
        <OtherEmail groupName={shown.groupName} email={shown.email} loggedInAs={shown.loggedInAs} />
      );
    }
    case 'open': {
      return (
        <JoinCard
          chosen={{ token }}
          groupName={shown.groupName}
          inviter={shown.inviter}
          email={shown.email}
        />
      );
    }
  }
}
