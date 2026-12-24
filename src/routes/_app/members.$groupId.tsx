import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { MembersPage } from '../../screens/members/members-page.tsx';

export const Route = createFileRoute('/_app/members/$groupId')({ component: MembersRoute });

function MembersRoute(): ReactElement {
  const { groupId } = Route.useParams();
  // What was typed for one Group must not follow the switcher to another.
  return <MembersPage key={groupId} groupId={groupId} />;
}
