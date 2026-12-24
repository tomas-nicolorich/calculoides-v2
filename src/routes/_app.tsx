import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { returnTo } from '../screens/auth/return-to.ts';
import { AppShell } from '../screens/shell/app-shell.tsx';
import { askWhoIsLoggedIn, rememberUser } from '../screens/shell/logged-in-user.ts';

// The protected screens. Their server functions still check the login themselves.
export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ location }) => {
    const user = await askWhoIsLoggedIn();
    if (user === null) {
      // oxlint-disable-next-line typescript/only-throw-error -- TanStack Router redirects by throwing this Response
      throw redirect({ to: '/login', search: returnTo(location.href) });
    }
    return { user };
  },
  component: AppLayout,
});

function AppLayout(): ReactElement {
  const { user } = Route.useRouteContext();
  useEffect(() => {
    rememberUser(user);
  }, [user]);
  return (
    <AppShell user={user}>
      <Outlet />
    </AppShell>
  );
}
