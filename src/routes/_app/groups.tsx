import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { MyGroups } from '../../screens/groups/my-groups.tsx';
import { ReceivedInvitations } from '../../screens/invitations/received-invitations.tsx';

export const Route = createFileRoute('/_app/groups')({ component: GroupsPage });

function GroupsPage(): ReactElement {
  return (
    <MyGroups>
      <ReceivedInvitations />
    </MyGroups>
  );
}
