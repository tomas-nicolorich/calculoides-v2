import type { ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import { AuthCard } from '../auth/auth-card.tsx';

/**
 * The one page for a link that expired, was cancelled or replaced, or was
 * answered. It doesn't name the Group.
 */
export function DeadLink(): ReactElement {
  return (
    <AuthCard
      title="This link no longer works"
      subtitle="Ask the Owner of the Group for a new Invitation."
    >
      <Link
        to="/groups"
        reloadDocument
        className="block w-full text-center rounded-md h-10 leading-10 border border-slate-200 dark:border-slate-800 font-medium"
      >
        Go to Calculoides
      </Link>
    </AuthCard>
  );
}
