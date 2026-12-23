import { useState } from 'react';
import type { ReactElement } from 'react';
import { useHydrated, useNavigate } from '@tanstack/react-router';
import { submitLogout } from '../server/accounts.functions.ts';
import { Alert } from './ui/alert.tsx';
import { Button } from './ui/button.tsx';

/** Stands in for My Groups until that screen is built. */
export function GroupsPlaceholder(): ReactElement {
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut(): Promise<void> {
    setPending(true);
    setFailed(false);
    try {
      await submitLogout();
      // A full load, so that nothing of this User stays in memory.
      await navigate({ to: '/login', reloadDocument: true });
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <main className="mx-auto max-w-md space-y-6 px-4 py-10 text-center">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Groups</h1>
      {failed && <Alert>Couldn&apos;t sign out. Please try again.</Alert>}
      <Button
        variant="outline"
        disabled={!hydrated || pending}
        onClick={() => {
          void signOut();
        }}
      >
        {pending ? 'Signing out...' : 'Sign Out'}
      </Button>
    </main>
  );
}
