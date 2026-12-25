import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { DashboardPage } from '../../screens/dashboard/dashboard-page.tsx';
import { validateMonthSearch } from '../../screens/month/month-search.ts';

export const Route = createFileRoute('/_app/dashboard/$groupId')({
  validateSearch: validateMonthSearch,
  component: DashboardRoute,
});

function DashboardRoute(): ReactElement {
  const { groupId } = Route.useParams();
  return <DashboardPage groupId={groupId} />;
}
