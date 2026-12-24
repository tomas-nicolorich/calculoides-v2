import type { ReactElement } from 'react';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { LinkPage, type Form } from '../../screens/invitations/link-page.tsx';
import { fetchInvitationLink } from '../../server/invitation-answers.functions.ts';

// Where an Invitation's link leads. Looking at it answers nothing.
export const Route = createFileRoute('/_open/invitations/$token')({
  validateSearch: ({ form }: Record<string, unknown>): { form?: Form } =>
    form === 'signup' || form === 'login' ? { form } : {},
  // Asked on every visit, so that a login or a logout shows at once.
  beforeLoad: async ({ params }) => {
    const shown = await fetchInvitationLink({ data: { token: params.token } });
    if (shown.state === 'joined') {
      // oxlint-disable-next-line typescript/only-throw-error -- TanStack Router redirects by throwing this Response
      throw redirect({ to: '/dashboard/$groupId', params: { groupId: shown.groupId } });
    }
    return { shown };
  },
  component: InvitationPage,
});

function InvitationPage(): ReactElement {
  const { token } = Route.useParams();
  const { form } = Route.useSearch();
  const { shown } = Route.useRouteContext();
  return <LinkPage token={token} form={form} shown={shown} />;
}
