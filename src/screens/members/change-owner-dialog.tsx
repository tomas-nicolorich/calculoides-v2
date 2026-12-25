import { useState } from 'react';
import type { ReactElement } from 'react';
import { submitNewOwner } from '../../server/members.functions.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { MemberField } from './member-field.tsx';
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

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Change the Owner"
      description={`The new Owner manages ${groupName}. You stay as a Member.`}
      pending={pending}
      onSubmit={() => {
        save(memberId);
      }}
      failure={failure}
      submit={{ label: 'Make Owner', disabled: refused || memberId === '' }}
    >
      <MemberField
        id="new-owner"
        label="New Owner"
        members={others}
        value={memberId}
        onChange={setMemberId}
        disabled={pending}
      />
    </FormDialog>
  );
}
