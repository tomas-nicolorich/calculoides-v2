// An Invitation's link opened by someone logged in with another email.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { useHydrated } from '@tanstack/react-router';
import { submitLogout } from '../../server/accounts.functions.ts';
import { AuthCard } from '../auth/auth-card.tsx';
import { generalError } from '../auth/submission.ts';
import { announceSignOut } from '../shell/signed-out.ts';
import { Button } from '../ui/button.tsx';
import { FormError } from '../ui/form.tsx';

/** Names both emails. This account can't answer, only log out and continue. */
export function OtherEmail({
  groupName,
  email,
  loggedInAs,
}: {
  groupName: string;
  email: string;
  loggedInAs: string;
}): ReactElement {
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function logOut(): Promise<void> {
    setPending(true);
    setFailed(false);
    try {
      await submitLogout();
      announceSignOut();
      // A full load of this page, so that nothing of this User stays in memory.
      window.location.reload();
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <AuthCard title="This Invitation is for another email" subtitle={`Join ${groupName}`}>
      <dl className="mb-4 space-y-2 text-sm">
        {[
          ['Invited', email],
          ['You are logged in as', loggedInAs],
        ].map(([label, address]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
            <dd className="font-medium [overflow-wrap:anywhere]">{address}</dd>
          </div>
        ))}
      </dl>
      <FormError message={failed ? generalError : null} className="mb-4" />
      <Button className="h-10 w-full" disabled={!hydrated || pending} onClick={() => void logOut()}>
        Log out and continue
      </Button>
    </AuthCard>
  );
}
