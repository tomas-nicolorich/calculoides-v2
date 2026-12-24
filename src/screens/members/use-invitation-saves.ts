// Inviting, resending, cancelling and removing, one at a time, and what the screen
// says after each.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  submitInvitation,
  submitInvitationRemoval,
  submitInvitationResend,
} from '../../server/invitations.functions.ts';
// Ticket 68 gave this message to the login screens.
import { tooMany } from '../auth/submission.ts';
import { reloadGroups } from '../groups/queries.ts';
import { refusedBecause, unconfirmedSave } from './use-group-save.ts';

export type InvitationSave =
  | { kind: 'invite'; email: string }
  | { kind: 'resend' | 'cancel' | 'remove'; invitationId: string; email: string };

type Result = Awaited<
  ReturnType<
    typeof submitInvitation | typeof submitInvitationResend | typeof submitInvitationRemoval
  >
>;

interface Notice {
  tone: 'success' | 'error';
  text: string;
  action?: { label: string; onClick: () => void };
}

function send(groupId: string, save: InvitationSave): Promise<Result> {
  if (save.kind === 'invite') {
    return submitInvitation({ data: { groupId, email: save.email } });
  }
  const data = { groupId, invitationId: save.invitationId };
  return save.kind === 'resend'
    ? submitInvitationResend({ data })
    : submitInvitationRemoval({ data });
}

function success(text: string): Notice {
  return { tone: 'success', text };
}

function failure(text: string): Notice {
  return { tone: 'error', text };
}

/** What to say about a save that the server answered. */
function noticeOf(
  save: InvitationSave,
  result: Result,
  { groupName, run }: { groupName: string; run: (next: InvitationSave) => void },
): Notice {
  const email = save.email.trim().toLowerCase();
  switch (result.outcome) {
    case 'sent': {
      return success(
        save.kind === 'invite'
          ? `Invitation sent to ${email}.`
          : `New link sent to ${email}. The old one no longer works.`,
      );
    }
    case 'email-not-sent': {
      return failure(
        `The Invitation is saved, but the email to ${email} failed. Resend it from the list.`,
      );
    }
    case 'done': {
      return success(
        save.kind === 'cancel'
          ? `Invitation to ${email} cancelled. Its link no longer works.`
          : `${email} removed from the list.`,
      );
    }
    case 'already-member': {
      return failure(`${result.name} is already a Member of ${groupName}.`);
    }
    case 'already-invited': {
      const { invitationId } = result;
      const resend = () => {
        run({ kind: 'resend', invitationId, email });
      };
      return {
        ...failure(`${email} already has an unanswered Invitation.`),
        action: { label: 'Resend it', onClick: resend },
      };
    }
    case 'invalid-email': {
      return failure('Enter one email address, like name@example.com.');
    }
    case 'gone': {
      return failure('That Invitation is no longer in the list.');
    }
    case 'refused': {
      return failure(refusedBecause(result.role));
    }
    case 'too-many-for-minutes':
    case 'too-many-for-an-hour': {
      break;
    }
  }
  return failure(tooMany[result.outcome]);
}

/** The outcomes after which the typed email has been dealt with. */
const taken = new Set<Result['outcome']>(['sent', 'email-not-sent', 'already-invited']);

export function useInvitationSaves({
  groupId,
  groupName,
  onInvited,
}: {
  groupId: string;
  groupName: string;
  /** The typed email is in the list now. */
  onInvited: () => void;
}): {
  run: (save: InvitationSave) => void;
  /** The save that is on its way, if one is. */
  running: InvitationSave | null;
  /** The permission is gone, so trying again is pointless. */
  refused: boolean;
  notice: Notice | null;
} {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (save: InvitationSave) => send(groupId, save),
    onSuccess: async (result, save) => {
      // Someone who is no longer a Member would reload into "no access", and
      // lose what they typed.
      if (result.outcome !== 'refused' || result.role !== null) {
        await reloadGroups(queryClient);
      }
      if (save.kind === 'invite' && taken.has(result.outcome)) {
        onInvited();
      }
    },
  });
  const { data, variables, isError, isPending, mutate } = mutation;

  let notice: Notice | null = null;
  if (isError) {
    notice = failure(unconfirmedSave);
  } else if (data !== undefined && variables !== undefined && !isPending) {
    notice = noticeOf(variables, data, { groupName, run: mutate });
  }

  return {
    run: mutate,
    running: isPending ? variables : null,
    refused: data?.outcome === 'refused',
    notice,
  };
}
