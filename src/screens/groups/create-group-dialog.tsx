import { useState } from 'react';
import type { ReactElement } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { submitNewGroup } from '../../server/groups.functions.ts';
import { unconfirmedSave } from '../submission.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { Field } from '../ui/form.tsx';
import { Input } from '../ui/input.tsx';
import { reloadGroups } from './queries.ts';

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
        await reloadGroups(queryClient);
        onClose();
      }
    },
  });

  let failure: string | null = null;
  if (save.isError) {
    failure = unconfirmedSave;
  } else if (save.data === 'refused') {
    failure = "This Group couldn't be created. Close this window and try again.";
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Create New Group"
      description="Set up a new shared budgeting group."
      pending={save.isPending}
      onSubmit={() => {
        save.mutate(name);
      }}
      failure={failure}
      submit={{ label: 'Create Group', disabled: name.trim() === '' }}
    >
      <Field id="group-name" label="Group Name">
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
      </Field>
    </FormDialog>
  );
}
