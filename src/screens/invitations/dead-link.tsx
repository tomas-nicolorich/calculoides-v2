import type { ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import { AuthCard, linkButton } from '../auth/auth-card.tsx';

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
      <Link to="/groups" reloadDocument className={linkButton()}>
        Go to Calculoides
      </Link>
    </AuthCard>
  );
}
