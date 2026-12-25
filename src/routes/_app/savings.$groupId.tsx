import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { validateMonthSearch } from '../../screens/month/month-search.ts';
import { SavingsPage } from '../../screens/savings/savings-page.tsx';

export const Route = createFileRoute('/_app/savings/$groupId')({
  // The page has no month of its own, and keeps the one chosen elsewhere.
  validateSearch: validateMonthSearch,
  component: SavingsRoute,
});

function SavingsRoute(): ReactElement {
  const { groupId } = Route.useParams();
  // An open dialog of one Group must not follow the switcher to another.
  return <SavingsPage key={groupId} groupId={groupId} />;
}
