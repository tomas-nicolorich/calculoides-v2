// Leaving and removing: which dialog a row of the list opens.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { DeleteGroupDialog } from './delete-group-dialog.tsx';
import { LeaveDialog } from './leave-dialog.tsx';
import type { MembersPageData } from './queries.ts';
import { RemoveMemberDialog } from './remove-member-dialog.tsx';
import { useOpening } from './use-opening.ts';

type Member = MembersPageData['members'][number];

export function useDepartures(
  groupId: string,
  page: MembersPageData,
): {
  onLeave: () => void;
  /** Missing for someone who isn't the Owner. */
  onRemove?: (member: Member) => void;
  /** Render them outside what a change of role takes away. */
  dialogs: ReactElement;
} {
  const leaving = useOpening();
  const removing = useOpening();
  // Kept after closing, and after the list no longer has them.
  const [removed, setRemoved] = useState<Member | null>(null);
  const isOwner = page.role === 'owner';
  const self = page.members.find((member) => member.isSelf);
  const others = page.members.filter((member) => !member.isSelf);
  // A Group keeps a Member, so the last one is offered to delete it instead. It
  // can turn out so while the dialog to leave is open.
  const isLast = others.length === 0;

  return {
    onLeave: leaving.show,
    onRemove: isOwner
      ? (member) => {
          setRemoved(member);
          removing.show();
        }
      : undefined,
    dialogs: (
      <>
        <LeaveDialog
          key={`leave-${leaving.opening}`}
          open={leaving.open && !isLast}
          groupId={groupId}
          groupName={page.name}
          memberId={self?.id ?? ''}
          isOwner={isOwner}
          others={others}
          onClose={leaving.close}
        />
        <DeleteGroupDialog
          key={`last-${leaving.opening}`}
          open={leaving.open && isLast}
          groupId={groupId}
          groupName={page.name}
          explanation="You are the last Member, so you can't leave. You can delete the Group instead."
          onClose={leaving.close}
        />
        {removed !== null && (
          <RemoveMemberDialog
            key={`remove-${removing.opening}`}
            open={removing.open}
            groupId={groupId}
            member={removed}
            onClose={removing.close}
          />
        )}
      </>
    ),
  };
}
