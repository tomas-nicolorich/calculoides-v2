import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { submitNewOwner } from '../../server/members.functions.ts';
import { Button } from '../ui/button.tsx';
import { Field, FormError } from '../ui/form.tsx';
import { ResponsiveDialog } from '../ui/responsive-dialog.tsx';
import { Select } from '../ui/select.tsx';
import type { MembersPageData } from './queries.ts';
import { useGroupSave } from './use-group-save.ts';

interface ChangeOwnerDialogProps {
  open: boolean;
  groupId: string;
  groupName: string;
  /** Who can take over. The first is preselected. */
  others: MembersPageData['members'];
  onClose: () => void;
}

/** Give it a new `key` for each opening, so that it starts afresh. */
export function ChangeOwnerDialog({
  open,
  groupId,
  groupName,
  others,
  onClose,
}: ChangeOwnerDialogProps): ReactElement {
  const [memberId, setMemberId] = useState(others[0]?.id ?? '');
  const { save, pending, refused, failure } = useGroupSave(
    (chosen: string) => submitNewOwner({ data: { groupId, memberId: chosen } }),
    onClose,
  );

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    save(memberId);
  }

  return (
    <ResponsiveDialog
      open={open}
      // Stays open while saving, so that the outcome is seen.
      onOpenChange={(next) => {
        if (!next && !pending) {
          onClose();
        }
      }}
      title="Change the Owner"
      description={`The new Owner manages ${groupName}. You stay as a Member.`}
      hideCloseButton
    >
      <form onSubmit={submit} className="space-y-4">
        <Field id="new-owner" label="New Owner">
          <Select
            id="new-owner"
            value={memberId}
            onChange={setMemberId}
            // The email tells two people with one name apart.
            options={others.map((member) => ({
              value: member.id,
              label: `${member.name} (${member.email})`,
            }))}
            disabled={pending}
          />
        </Field>

        <FormError message={failure} className="text-left" />

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" disabled={pending || refused || memberId === ''}>
            {pending ? 'Saving…' : 'Make Owner'}
          </Button>
        </div>
      </form>
    </ResponsiveDialog>
  );
}
