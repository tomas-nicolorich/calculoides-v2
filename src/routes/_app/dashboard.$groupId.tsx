import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { GroupPage } from '../../screens/groups/group-page.tsx';

export const Route = createFileRoute('/_app/dashboard/$groupId')({ component: DashboardRoute });

function DashboardRoute(): ReactElement {
  const { groupId } = Route.useParams();
  return <GroupPage groupId={groupId} />;
}
