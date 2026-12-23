import { createFileRoute, redirect } from '@tanstack/react-router';
import { fetchCurrentUser } from '../server/accounts.functions.ts';

// The protected screens. Their server functions still check the login themselves.
export const Route = createFileRoute('/_app')({
  beforeLoad: async () => {
    const user = await fetchCurrentUser();
    if (user === null) {
      // oxlint-disable-next-line typescript/only-throw-error -- TanStack Router redirects by throwing this Response
      throw redirect({ to: '/login' });
    }
    return { user };
  },
});
