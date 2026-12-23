import { useState } from 'react';
import { useHydrated, useNavigate } from '@tanstack/react-router';
import { submitLogout } from '../../server/accounts.functions.ts';

export function useSignOut(): { signOut: () => void; disabled: boolean; failed: boolean } {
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

  return { signOut: () => void signOut(), disabled: !hydrated || pending, failed };
}
