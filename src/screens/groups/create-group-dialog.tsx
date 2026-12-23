import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { submitNewGroup } from '../../server/groups.functions.ts';
import { Button } from '../ui/button.tsx';
import { Input } from '../ui/input.tsx';
import { ResponsiveDialog } from '../ui/responsive-dialog.tsx';
import { groupsKey } from './queries.ts';

interface CreateGroupDialogProps {
  open: boolean;
  /** Chosen when the dialog opens, so that trying again can't create a second Group. */
  groupId: string;
  onClose: () => void;
}

export function CreateGroupDialog({
  open,
  groupId,
  onClose,
}: CreateGroupDialogProps): ReactElement {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const save = useMutation({
    mutationFn: (groupName: string) => submitNewGroup({ data: { id: groupId, name: groupName } }),
    onSuccess: async (outcome) => {
      if (outcome === 'created') {
        // A load that started before the save would miss the new Group.
        await queryClient.cancelQueries({ queryKey: groupsKey });
        await queryClient.invalidateQueries({ queryKey: groupsKey });
        onClose();
      }
    },
  });

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    save.mutate(name);
  }

  let failure: string | null = null;
  if (save.isError) {
    failure = "We couldn't confirm that this was saved. Try again.";
  } else if (save.data === 'refused') {
    failure = "This Group couldn't be created. Close this window and try again.";
  }

  return (
    <ResponsiveDialog
      open={open}
      // Stays open while saving, so that the outcome is seen.
      onOpenChange={(next) => {
        if (!next && !save.isPending) {
          onClose();
        }
      }}
      title="Create New Group"
      description="Set up a new shared budgeting group."
      hideCloseButton
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <label
            htmlFor="group-name"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Group Name
          </label>
          <Input
            id="group-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
            placeholder="e.g. My Group"
            required
            autoFocus
            autoComplete="off"
            readOnly={save.isPending}
          />
        </div>

        {failure !== null && (
          <p role="alert" className="text-sm text-brand-expense">
            {failure}
          </p>
        )}

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" disabled={save.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" disabled={save.isPending || name.trim() === ''}>
            {save.isPending ? 'Saving…' : 'Create Group'}
          </Button>
        </div>
      </form>
    </ResponsiveDialog>
  );
}
