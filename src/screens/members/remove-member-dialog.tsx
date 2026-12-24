import type { ReactElement, SubmitEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { submitMemberRemoval } from '../../server/members.functions.ts';
import { Button } from '../ui/button.tsx';
import { FormError } from '../ui/form.tsx';
import { ResponsiveDialog } from '../ui/responsive-dialog.tsx';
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

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    save(member.id);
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
      title={`Remove ${member.name}?`}
      hideCloseButton
    >
      <form onSubmit={submit} className="space-y-4">
        <DepartureBalances
          query={balances}
          before="They lose access at once. Their records stay, and they still count"
          label="Their balance in Open Periods"
        />

        <FormError message={failure} className="text-left" />

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="expense"
            className="flex-1"
            disabled={pending || refused || balances.data === undefined}
          >
            {pending ? 'Saving…' : 'Remove'}
          </Button>
        </div>
      </form>
    </ResponsiveDialog>
  );
}
