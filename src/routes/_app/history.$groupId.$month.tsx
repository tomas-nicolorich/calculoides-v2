import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { MonthPage } from '../../screens/history/month-page.tsx';
import { validateMonthSearch } from '../../screens/month/month-search.ts';

export const Route = createFileRoute('/_app/history/$groupId/$month')({
  // The page shows the month its path names, and keeps the one chosen elsewhere.
  validateSearch: validateMonthSearch,
  component: HistoryMonthRoute,
});

function HistoryMonthRoute(): ReactElement {
  const { groupId, month } = Route.useParams();
  return <MonthPage groupId={groupId} address={month} />;
}
