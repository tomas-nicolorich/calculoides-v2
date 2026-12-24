import { createFileRoute, redirect } from '@tanstack/react-router';
import { DeadConfirmationLink } from '../../screens/auth/dead-confirmation-link.tsx';
import { fetchCurrentUser } from '../../server/accounts.functions.ts';

// Where a confirmation link lands. A link that works has logged the User in. One
// that was already used has not, and one that expired or was replaced says so
// with `error`.
export const Route = createFileRoute('/_open/confirmation')({
  validateSearch: ({ error }: Record<string, unknown>): { error?: string } =>
    typeof error === 'string' ? { error } : {},
  beforeLoad: async ({ search }) => {
    if (search.error === undefined && (await fetchCurrentUser()) !== null) {
      // oxlint-disable-next-line typescript/only-throw-error -- TanStack Router redirects by throwing this Response
      throw redirect({ to: '/groups' });
    }
  },
  component: DeadConfirmationLink,
});
