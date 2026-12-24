import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { submitGroupDeletion } from '../../server/groups.functions.ts';
import { groupQuery, groupsKey, myGroupsQuery, reloadGroups } from '../groups/queries.ts';
import { Button } from '../ui/button.tsx';
import { Field, FormError } from '../ui/form.tsx';
import { Input } from '../ui/input.tsx';
import { ResponsiveDialog } from '../ui/responsive-dialog.tsx';

/** Deletes the Group, and then lands on My Groups without it. */
function useGroupDeletion(groupId: string) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => submitGroupDeletion({ data: { groupId } }),
    onSuccess: async ({ outcome }) => {
      if (outcome === 'refused') {
        // The page behind then shows what the User still is, or "no access" to
        // someone for whom the Group is gone, as after a delete whose answer was lost.
        await reloadGroups(queryClient);
        return;
      }
      await queryClient.cancelQueries({ queryKey: groupsKey });
      queryClient.setQueryData(myGroupsQuery.queryKey, (groups) =>
        groups?.filter((group) => group.id !== groupId),
      );
      await navigate({ to: '/groups', replace: true });
      // Only now, or the page of the Group would load it again on its way out.
      queryClient.removeQueries({ queryKey: groupQuery(groupId).queryKey });
      await reloadGroups(queryClient);
    },
  });
}

interface DeleteGroupDialogProps {
  open: boolean;
  groupId: string;
  groupName: string;
  /** Why the dialog is open, for someone who didn't ask to delete. */
  explanation?: string;
  onClose: () => void;
}

/** Give it a new `key` for each opening, so that it starts afresh. */
export function DeleteGroupDialog({
  open,
  groupId,
  groupName,
  explanation,
  onClose,
}: DeleteGroupDialogProps): ReactElement {
  const [typed, setTyped] = useState('');
  const deletion = useGroupDeletion(groupId);
  const pending = deletion.isPending;
  const refused = deletion.data?.outcome === 'refused';
  const confirmed = typed.trim() === groupName.trim();

  let failure: string | null = null;
  if (deletion.isError) {
    failure = "We couldn't confirm that the Group was deleted. Try again.";
  } else if (refused) {
    failure = "You are no longer the Owner of this Group, so it wasn't deleted.";
  }

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    deletion.mutate();
  }

  return (
    <ResponsiveDialog
      open={open}
      // Stays open while deleting, so that the outcome is seen.
      onOpenChange={(next) => {
        if (!next && !pending) {
          onClose();
        }
      }}
      title={`Delete ${groupName}?`}
      description={explanation}
      hideCloseButton
    >
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          This permanently deletes the Group for all Members, with every Expense, Transfer, Savings
          Goal and archived month in it. This can&apos;t be undone.
        </p>
        <Field
          id="delete-group-name"
          label={
            <>
              Type <strong className="whitespace-pre-wrap">{groupName}</strong> to confirm
            </>
          }
        >
          <Input
            id="delete-group-name"
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value);
            }}
            // A phone's keyboard must not change what is typed.
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            readOnly={pending}
          />
        </Field>

        <FormError message={failure} className="text-left" />

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="expense"
            className="flex-1"
            disabled={pending || refused || !confirmed}
          >
            {pending ? 'Deleting…' : 'Delete Group'}
          </Button>
        </div>
      </form>
    </ResponsiveDialog>
  );
}
