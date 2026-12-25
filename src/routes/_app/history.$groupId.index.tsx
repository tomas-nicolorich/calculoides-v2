import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { HistoryPage } from '../../screens/history/history-page.tsx';
import { validateMonthSearch } from '../../screens/month/month-search.ts';

export const Route = createFileRoute('/_app/history/$groupId/')({
  // The page lists every month, and keeps the one chosen elsewhere.
  validateSearch: validateMonthSearch,
  component: HistoryRoute,
});

function HistoryRoute(): ReactElement {
  const { groupId } = Route.useParams();
  return <HistoryPage groupId={groupId} />;
}
