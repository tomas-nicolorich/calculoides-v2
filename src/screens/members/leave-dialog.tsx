import { useState } from 'react';
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FormDialog } from '../ui/form-dialog.tsx';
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
  const { leave, pending, ended, failure } = useDeparture(groupId);
  // The one who was picked may have gone since.
  const nextOwnerId = (others.find((member) => member.id === picked) ?? others[0])?.id;

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={`Leave ${groupName}?`}
      pending={pending}
      onSubmit={() => {
        // The month the dialog names. The button waits for it.
        if (balances.data) {
          leave({
            month: balances.data.currentMonth,
            nextOwnerId: isOwner ? nextOwnerId : undefined,
          });
        }
      }}
      failure={failure}
      // Nobody leaves without having seen their balances.
      submit={{
        label: 'Leave Group',
        variant: 'expense',
        disabled: ended || balances.data === undefined,
      }}
    >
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
    </FormDialog>
  );
}
