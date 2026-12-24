import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { ProfilePage } from '../../screens/profile/profile-page.tsx';

export const Route = createFileRoute('/_app/profile')({
  // A link for a new email that failed lands here with why.
  validateSearch: (search: Record<string, unknown>): { error?: string } =>
    typeof search.error === 'string' ? { error: search.error } : {},
  component: ProfileRoute,
});

function ProfileRoute(): ReactElement {
  const { user } = Route.useRouteContext();
  const { error } = Route.useSearch();
  return <ProfilePage user={user} linkFailed={error !== undefined} />;
}
