// An Invitation's link opened by someone logged in with another email.
import type { ReactElement } from 'react';
import { AuthCard } from '../auth/auth-card.tsx';
import { useSignOut } from '../shell/use-sign-out.tsx';
import { generalError } from '../submission.ts';
import { Button } from '../ui/button.tsx';
import { FormError } from '../ui/form.tsx';

/** This page again, which then shows what a logged-out visitor sees. */
function reload(): void {
  window.location.reload();
}

/** Names both emails. This User can't answer, only sign out and continue. */
export function OtherEmail({
  groupName,
  email,
  loggedInAs,
}: {
  groupName: string;
  email: string;
  loggedInAs: string;
}): ReactElement {
  const { signOut, disabled, failed } = useSignOut(reload);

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
      <Button className="h-10 w-full" disabled={disabled} onClick={signOut}>
        Sign Out and continue
      </Button>
    </AuthCard>
  );
}
