import { createFileRoute } from '@tanstack/react-router';
import { answerEmailLink } from '../../../server/accounts.functions.ts';

// Where the confirmation link points. It is the only Better Auth address that is
// open to the web: screens go through server functions.
export const Route = createFileRoute('/api/auth/verify-email')({
  server: {
    handlers: { GET: ({ request }) => answerEmailLink(request) },
  },
});
