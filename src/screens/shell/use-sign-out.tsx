import { useState } from 'react';
import type { ReactElement } from 'react';
import { useHydrated, useNavigate } from '@tanstack/react-router';
import { submitLogout } from '../../server/accounts.functions.ts';
import { cn } from '../ui/cn.ts';
import { FormError } from '../ui/form.tsx';

/** Under a menu's Sign Out button. The menu lines it up with its own rows. */
export function SignOutError({
  failed,
  className,
}: {
  failed: boolean;
  className: string;
}): ReactElement {
  return (
    <FormError
      message={failed ? "Couldn't sign out. Please try again." : null}
      className={cn('text-left text-xs', className)}
    />
  );
}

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
