// The Invitations that wait for the User, at the top of My Groups.
import type { ReactElement } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useHydrated, useNavigate } from '@tanstack/react-router';
import {
  fetchReceivedInvitations,
  submitDecline,
} from '../../server/invitation-answers.functions.ts';
import { groupsKey, myGroupsQuery, reloadGroups } from '../groups/queries.ts';
import { unconfirmedSave } from '../submission.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { Card } from '../ui/card.tsx';
import { LoadError } from '../ui/load-error.tsx';

type Received = Awaited<ReturnType<typeof fetchReceivedInvitations>>[number];

/**
 * The list, and what to say when it can't be loaded. Nothing stands in for it
 * while it loads: most Users have no Invitation, so a placeholder would only
 * flicker above their Groups.
 */
function useReceivedInvitations(): { invitations: Received[]; loadError: ReactElement | null } {
  const groups = useQuery(myGroupsQuery);
  const { data, isError, refetch } = useQuery({
    // Under the Groups' key, so that reloading My Groups reloads these too.
    queryKey: [...groupsKey, 'received'],
    queryFn: () => fetchReceivedInvitations(),
  });
  // When the Groups didn't load either, their message says enough.
  const loadError =
    isError && !groups.isError ? (
      <LoadError
        message="Couldn't load your Invitations."
        stale={data !== undefined}
        onRetry={() => void refetch()}
      />
    ) : null;
  return { invitations: data ?? [], loadError };
}

function InvitationCard({
  invitation: { id, groupName, inviter },
  disabled,
  declining,
  onDecline,
}: {
  invitation: Received;
  disabled: boolean;
  declining: boolean;
  onDecline: () => void;
}): ReactElement {
  const navigate = useNavigate();
  const headingId = `invitation-${id}`;
  return (
    <article aria-labelledby={headingId}>
      <Card accent="balance" className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="text-xl font-bold text-slate-900 dark:text-white [overflow-wrap:anywhere]"
          >
            {groupName}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {inviter} invited you to join
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            disabled={disabled}
            onClick={() =>
              void navigate({ to: '/join/$invitationId', params: { invitationId: id } })
            }
          >
            Accept
          </Button>
          <Button variant="outline" disabled={disabled} onClick={onDecline}>
            {declining ? 'Saving…' : 'Decline'}
          </Button>
        </div>
      </Card>
    </article>
  );
}

export function ReceivedInvitations(): ReactElement | null {
  const hydrated = useHydrated();
  const queryClient = useQueryClient();
  const { invitations, loadError } = useReceivedInvitations();
  const decline = useMutation({
    mutationFn: (invitationId: string) => submitDecline({ data: { invitationId } }),
    onSuccess: () => reloadGroups(queryClient),
  });

  let failure: string | null = null;
  if (decline.isError) {
    failure = unconfirmedSave;
  } else if (decline.data?.outcome === 'gone') {
    failure = 'That Invitation no longer waits for an answer.';
  }
  if (failure === null && loadError === null && invitations.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      {loadError}
      {failure !== null && <Alert>{failure}</Alert>}
      {invitations.map((invitation) => (
        <InvitationCard
          key={invitation.id}
          invitation={invitation}
          disabled={!hydrated || decline.isPending}
          declining={decline.isPending && decline.variables === invitation.id}
          onDecline={() => {
            decline.mutate(invitation.id);
          }}
        />
      ))}
    </div>
  );
}
