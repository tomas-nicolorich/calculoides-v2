import { useState } from 'react';
import type { ReactElement } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useHydrated, useNavigate } from '@tanstack/react-router';
import { submitLogout } from '../../server/accounts.functions.ts';
import { cn } from '../ui/cn.ts';
import { FormError } from '../ui/form.tsx';
import { announceSignOut } from './signed-out.ts';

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

/**
 * Signs out, and then leads to the login screen. `leave` replaces that, and has
 * to load anew, so that nothing of this User stays in memory.
 */
export function useSignOut(leave?: () => void): {
  signOut: () => void;
  disabled: boolean;
  failed: boolean;
} {
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut(): Promise<void> {
    setPending(true);
    setFailed(false);
    try {
      await submitLogout();
      queryClient.clear();
      announceSignOut();
      if (leave === undefined) {
        // A full load, so that nothing of this User stays in memory, and in place
        // of this screen, so that Back doesn't lead to it.
        await navigate({ to: '/login', reloadDocument: true, replace: true });
      } else {
        leave();
      }
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return { signOut: () => void signOut(), disabled: !hydrated || pending, failed };
}
