import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { validateRecordSearch } from '../../screens/records/record-search.ts';
import { TransfersPage } from '../../screens/transfers/transfers-page.tsx';

export const Route = createFileRoute('/_app/transfers/$groupId')({
  validateSearch: validateRecordSearch,
  component: TransfersRoute,
});

function TransfersRoute(): ReactElement {
  const { groupId } = Route.useParams();
  return <TransfersPage groupId={groupId} />;
}
