import { useState } from 'react';
import type { ReactElement } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { submitGroupDeletion } from '../../server/groups.functions.ts';
import { reloadGroups } from '../groups/queries.ts';
import { useForgetGroup } from '../groups/use-forget-group.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { Field } from '../ui/form.tsx';
import { Input } from '../ui/input.tsx';

/** Deletes the Group, and then lands on My Groups without it. */
function useGroupDeletion(groupId: string) {
  const queryClient = useQueryClient();
  const forgetGroup = useForgetGroup();
  return useMutation({
    mutationFn: () => submitGroupDeletion({ data: { groupId } }),
    onSuccess: async ({ outcome }) => {
      if (outcome === 'refused') {
        // The page behind then shows what the User still is, or "no access" to
        // someone for whom the Group is gone, as after a delete whose answer was lost.
        await reloadGroups(queryClient);
        return;
      }
      await forgetGroup(groupId);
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

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={`Delete ${groupName}?`}
      description={explanation}
      pending={pending}
      onSubmit={() => {
        deletion.mutate();
      }}
      failure={failure}
      submit={{
        label: 'Delete Group',
        pendingLabel: 'Deleting…',
        variant: 'expense',
        disabled: refused || !confirmed,
      }}
    >
      <p className="text-sm text-slate-600 dark:text-slate-300">
        This permanently deletes the Group for all Members, with every Expense, Transfer, Savings
        Goal and archived month in it. This can&apos;t be undone.
      </p>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Print the Monthly Reports first if you want to keep them.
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
    </FormDialog>
  );
}
