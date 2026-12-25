import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { submitMemberRemoval } from '../../server/members.functions.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { DepartureBalances } from './departure-balances.tsx';
import { departureQuery, type MembersPageData } from './queries.ts';
import { useGroupSave } from './use-group-save.ts';

interface RemoveMemberDialogProps {
  open: boolean;
  groupId: string;
  member: MembersPageData['members'][number];
  onClose: () => void;
}

/** Give it a new `key` for each opening, so that it starts afresh. */
export function RemoveMemberDialog({
  open,
  groupId,
  member,
  onClose,
}: RemoveMemberDialogProps): ReactElement {
  const balances = useQuery({ ...departureQuery(groupId, member.id), enabled: open });
  const { save, pending, refused, failure } = useGroupSave(
    (memberId: string) => submitMemberRemoval({ data: { groupId, memberId } }),
    onClose,
  );

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={`Remove ${member.name}?`}
      pending={pending}
      onSubmit={() => {
        save(member.id);
      }}
      failure={failure}
      submit={{
        label: 'Remove',
        variant: 'expense',
        disabled: refused || balances.data === undefined,
      }}
    >
      <DepartureBalances
        query={balances}
        before="They lose access at once. Their records stay, and they still count"
        label="Their balance in Open Periods"
      />
    </FormDialog>
  );
}
