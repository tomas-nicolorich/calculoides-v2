import type { ReactElement } from 'react';
import { useHydrated, useRouter } from '@tanstack/react-router';
import { Alert } from './alert.tsx';

/** Shown where a page would be when loading it failed, as when its login check does. */
export function RouteError(): ReactElement {
  const router = useRouter();
  const hydrated = useHydrated();
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Alert
          // Runs the checks and loaders again.
          action={{ label: 'Retry', onClick: () => void router.invalidate(), disabled: !hydrated }}
        >
          Couldn&apos;t load this page.
        </Alert>
      </div>
    </div>
  );
}
