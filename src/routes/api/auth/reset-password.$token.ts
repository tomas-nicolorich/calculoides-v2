import { createFileRoute } from '@tanstack/react-router';
import { answerEmailLink } from '../../../server/accounts.functions.ts';

// Where a reset link points. It checks the link and goes on to the page for a
// new password, or to the same page saying that the link no longer works.
export const Route = createFileRoute('/api/auth/reset-password/$token')({
  server: {
    handlers: { GET: ({ request }) => answerEmailLink(request) },
  },
});
