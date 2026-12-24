import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { LoginForm } from '../../screens/auth/login-form.tsx';

export const Route = createFileRoute('/_auth/login')({
  // The screen to return to after a login that expired.
  validateSearch: ({ next }: Record<string, unknown>): { next?: string } =>
    typeof next === 'string' ? { next } : {},
  component: LoginPage,
});

function LoginPage(): ReactElement {
  const { next } = Route.useSearch();
  return <LoginForm next={next} />;
}
