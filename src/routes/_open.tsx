import type { ReactElement } from 'react';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { AuthShell } from '../screens/auth/auth-shell.tsx';

// The screens that emails lead to. They open for visitors and for someone logged
// in alike, because a link can arrive on any device.
export const Route = createFileRoute('/_open')({ component: OpenLayout });

function OpenLayout(): ReactElement {
  return (
    <AuthShell>
      <Outlet />
    </AuthShell>
  );
}
