import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../ui/button.tsx';
import { FormError } from '../ui/form.tsx';
import { ResponsiveDialog } from '../ui/responsive-dialog.tsx';
import { DepartureBalances } from './departure-balances.tsx';
import { MemberField } from './member-field.tsx';
import { departureQuery, type MembersPageData } from './queries.ts';
import { useDeparture } from './use-departure.ts';

interface LeaveDialogProps {
  open: boolean;
  groupId: string;
  groupName: string;
  /** The Member who is leaving. */
  memberId: string;
  isOwner: boolean;
  /** Who can take over, in the order they joined: the longest Tenure first. */
  others: MembersPageData['members'];
  onClose: () => void;
}

/** Give it a new `key` for each opening, so that it starts afresh. */
export function LeaveDialog({
  open,
  groupId,
  groupName,
  memberId,
  isOwner,
  others,
  onClose,
}: LeaveDialogProps): ReactElement {
  const [picked, setPicked] = useState('');
  const balances = useQuery({ ...departureQuery(groupId, memberId), enabled: open });
  const { leave, pending, failure } = useDeparture(groupId);
  // The one who was picked may have gone since.
  const nextOwnerId = (others.find((member) => member.id === picked) ?? others[0])?.id;

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    leave(isOwner ? nextOwnerId : undefined);
  }

  return (
    <ResponsiveDialog
      open={open}
      // Stays open while leaving, so that the outcome is seen.
      onOpenChange={(next) => {
        if (!next && !pending) {
          onClose();
        }
      }}
      title={`Leave ${groupName}?`}
      hideCloseButton
    >
      <form onSubmit={submit} className="space-y-4">
        <DepartureBalances
          query={balances}
          before="You lose access at once. Your records stay under your name, and you still count"
          label="Your balance in Open Periods"
        />
        {isOwner && (
          <MemberField
            id="next-owner"
            label="Who becomes the Owner?"
            members={others}
            value={nextOwnerId ?? ''}
            onChange={setPicked}
            disabled={pending}
          />
        )}

        <FormError message={failure} className="text-left" />

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="expense"
            className="flex-1"
            // Nobody leaves without having seen their balances.
            disabled={pending || balances.data === undefined}
          >
            {pending ? 'Saving…' : 'Leave Group'}
          </Button>
        </div>
      </form>
    </ResponsiveDialog>
  );
}
