// Joining or declining, from the joining card.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useRouter } from '@tanstack/react-router';
import { submitAcceptance, submitDecline } from '../../server/invitation-answers.functions.ts';
import { groupsKey } from '../groups/queries.ts';

/** The Invitation behind a link, or one named on My Groups. */
export type Chosen = { token: string } | { invitationId: string };

type Result =
  | Awaited<ReturnType<typeof submitAcceptance>>
  | Awaited<ReturnType<typeof submitDecline>>;

/** An income joins the Group, and none declines. */
function send(chosen: Chosen, incomeCents: number | null): Promise<Result> {
  return incomeCents === null
    ? submitDecline({ data: chosen })
    : submitAcceptance({ data: { ...chosen, incomeCents } });
}

/**
 * Sends the answer. An Invitation that can no longer be answered loads the page
 * again, which then says what is true now.
 */
export function useAnswer(chosen: Chosen): {
  answer: (incomeCents: number | null) => void;
  /** Stays so after a success, until the next screen is there. */
  busy: boolean;
  joining: boolean;
  failed: boolean;
} {
  const queryClient = useQueryClient();
  const router = useRouter();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: (incomeCents: number | null) => send(chosen, incomeCents),
    onSuccess: async (result) => {
      // What was loaded before the answer is wrong now, so it goes.
      queryClient.removeQueries({ queryKey: groupsKey });
      if (result.outcome === 'joined') {
        await navigate({ to: '/dashboard/$groupId', params: { groupId: result.groupId } });
      } else if (result.outcome === 'declined') {
        await navigate({ to: '/groups' });
      } else {
        await router.invalidate();
      }
    },
  });
  return {
    answer: mutation.mutate,
    busy: mutation.isPending || mutation.isSuccess,
    joining: mutation.isPending && mutation.variables !== null,
    failed: mutation.isError,
  };
}
