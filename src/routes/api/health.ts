import { createFileRoute } from '@tanstack/react-router';
import { answerHealthCheck } from '../../server/health.functions.ts';

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: { GET: () => answerHealthCheck() },
  },
});
