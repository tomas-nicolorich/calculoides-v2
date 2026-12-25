import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { ExpensesPage } from '../../screens/expenses/expenses-page.tsx';
import { validateRecordSearch } from '../../screens/records/record-search.ts';

export const Route = createFileRoute('/_app/expenses/$groupId')({
  validateSearch: validateRecordSearch,
  component: ExpensesRoute,
});

function ExpensesRoute(): ReactElement {
  const { groupId } = Route.useParams();
  return <ExpensesPage groupId={groupId} />;
}
