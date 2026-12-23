import { createFileRoute, redirect } from '@tanstack/react-router';
import { fetchCurrentUser } from '../server/accounts.functions.ts';

export const Route = createFileRoute('/')({
  beforeLoad: async () => {
    const user = await fetchCurrentUser();
    // oxlint-disable-next-line typescript/only-throw-error -- TanStack Router redirects by throwing this Response
    throw redirect({ to: user === null ? '/login' : '/groups' });
  },
});
