import type { ReactElement } from 'react';
import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { AuthShell } from '../screens/auth/auth-shell.tsx';
import { fetchCurrentUser } from '../server/accounts.functions.ts';

// The screens for visitors. Someone logged in goes to Groups instead.
export const Route = createFileRoute('/_auth')({
  beforeLoad: async () => {
    if ((await fetchCurrentUser()) !== null) {
      // oxlint-disable-next-line typescript/only-throw-error -- TanStack Router redirects by throwing this Response
      throw redirect({ to: '/groups' });
    }
  },
  component: AuthLayout,
});

function AuthLayout(): ReactElement {
  return (
    <AuthShell>
      <Outlet />
    </AuthShell>
  );
}
