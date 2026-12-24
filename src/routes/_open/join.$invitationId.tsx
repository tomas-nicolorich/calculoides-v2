import type { ReactElement } from 'react';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { returnTo } from '../../screens/auth/return-to.ts';
import { DeadLink } from '../../screens/invitations/dead-link.tsx';
import { JoinCard } from '../../screens/invitations/join-card.tsx';
import { fetchCurrentUser } from '../../server/accounts.functions.ts';
import { fetchReceivedInvitation } from '../../server/invitation-answers.functions.ts';

// The joining card for an Invitation on My Groups.
export const Route = createFileRoute('/_open/join/$invitationId')({
  beforeLoad: async ({ params, location }) => {
    if ((await fetchCurrentUser()) === null) {
      // oxlint-disable-next-line typescript/only-throw-error -- TanStack Router redirects by throwing this Response
      throw redirect({ to: '/login', search: returnTo(location.href) });
    }
    const shown = await fetchReceivedInvitation({ data: { invitationId: params.invitationId } });
    if (shown.state === 'joined') {
      // oxlint-disable-next-line typescript/only-throw-error -- TanStack Router redirects by throwing this Response
      throw redirect({ to: '/dashboard/$groupId', params: { groupId: shown.groupId } });
    }
    return { shown };
  },
  component: JoinPage,
});

function JoinPage(): ReactElement {
  const { invitationId } = Route.useParams();
  const { shown } = Route.useRouteContext();
  return shown.state === 'open' ? (
    <JoinCard
      chosen={{ invitationId }}
      groupName={shown.groupName}
      inviter={shown.inviter}
      email={shown.email}
    />
  ) : (
    <DeadLink />
  );
}
