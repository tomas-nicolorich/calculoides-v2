import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '../ui/badge.tsx';
import { Button } from '../ui/button.tsx';
import { LoadError } from '../ui/load-error.tsx';
import { Skeleton } from '../ui/skeleton.tsx';
import { invitationsQuery, type ListedInvitation } from './queries.ts';
import type { InvitationSave, useInvitationSaves } from './use-invitation-saves.ts';

type Saves = ReturnType<typeof useInvitationSaves>;

/** The day in Madrid, for example "14 December". */
function dayOf(instant: Date): string {
  return instant.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'Europe/Madrid',
  });
}

/** What each state looks like, and what the Owner can do about it. */
const states = {
  invited: {
    badge: 'Invited',
    tone: 'transfer',
    actions: ['resend', 'cancel'],
    detail: (expiresAt: Date) => `Expires on ${dayOf(expiresAt)}`,
  },
  'not-sent': {
    badge: 'Not sent',
    tone: 'expense',
    actions: ['resend', 'cancel'],
    detail: () => 'The email could not be sent',
  },
  expired: {
    badge: 'Expired',
    tone: 'neutral',
    actions: ['resend', 'remove'],
    detail: (expiresAt: Date) => `Expired on ${dayOf(expiresAt)}`,
  },
  declined: {
    badge: 'Declined',
    tone: 'neutral',
    actions: ['remove'],
    detail: () => 'They declined the Invitation',
  },
} as const;

const actionNames = { resend: 'Resend', cancel: 'Cancel', remove: 'Remove' };

const rowClass =
  'flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 py-3 last:border-0 dark:border-slate-800';

/** Whether the save on its way is the one this button asked for. */
function isRunning(running: InvitationSave | null, kind: string, invitationId: string): boolean {
  return (
    running?.kind === kind && 'invitationId' in running && running.invitationId === invitationId
  );
}

function Row({ invitation, saves }: { invitation: ListedInvitation; saves: Saves }): ReactElement {
  const { id, email, status, expiresAt } = invitation;
  const state = states[status];
  return (
    <li className={rowClass}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 font-medium text-slate-900 dark:text-white">
          <span className="[overflow-wrap:anywhere]">{email}</span>
          <Badge tone={state.tone}>{state.badge}</Badge>
        </div>
        <div className="text-sm text-slate-500 dark:text-slate-400">{state.detail(expiresAt)}</div>
      </div>
      <div className="flex gap-2">
        {state.actions.map((kind) => (
          <Button
            key={kind}
            size="sm"
            variant={kind === 'resend' ? 'outline' : 'ghost'}
            disabled={saves.running !== null || saves.refused}
            onClick={() => {
              saves.run({ kind, invitationId: id, email });
            }}
          >
            {isRunning(saves.running, kind, id) ? 'Saving…' : actionNames[kind]}
          </Button>
        ))}
      </div>
    </li>
  );
}

export function InvitationList({
  groupId,
  saves,
}: {
  groupId: string;
  saves: Saves;
}): ReactElement {
  const { data: invitations, isError, refetch } = useQuery(invitationsQuery(groupId));
  return (
    <>
      {isError && (
        <LoadError
          message="Couldn't load the Invitations."
          stale={invitations !== undefined}
          onRetry={() => void refetch()}
        />
      )}
      {invitations === undefined && !isError && (
        <Skeleton className="h-10 w-full" data-testid="invitations-skeleton" />
      )}
      {invitations?.length === 0 && (
        <p className="text-sm text-slate-500 dark:text-slate-400">No Invitations to show.</p>
      )}
      {invitations != null && invitations.length > 0 && (
        <ul aria-label="Invitations">
          {invitations.map((invitation) => (
            <Row key={invitation.id} invitation={invitation} saves={saves} />
          ))}
        </ul>
      )}
    </>
  );
}
