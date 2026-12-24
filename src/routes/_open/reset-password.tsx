import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { ResetPasswordForm } from '../../screens/auth/reset-password-form.tsx';

export const Route = createFileRoute('/_open/reset-password')({
  // Without a token, the link no longer works.
  validateSearch: ({ token }: Record<string, unknown>): { token?: string } =>
    typeof token === 'string' ? { token } : {},
  component: ResetPasswordPage,
});

function ResetPasswordPage(): ReactElement {
  const { token } = Route.useSearch();
  return <ResetPasswordForm token={token} />;
}
