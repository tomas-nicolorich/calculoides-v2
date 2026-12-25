// "Delete All" of the Expenses or the Transfers of the month on screen, which only
// the Owner is offered.
import type { ReactElement } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { useOpening } from '../use-opening.ts';
import { DeleteAllDialog, type Kind } from './delete-all-dialog.tsx';

export function DeleteAll({
  groupId,
  view: { month, isArchived, records: filtered },
  records,
  total,
}: {
  groupId: string;
  view: { month: string; isArchived: boolean; records: { isDated: boolean } };
  records: Kind;
  /** The month's unfiltered list, which counts it and says what the User is. */
  total: {
    data: { role: 'owner' | 'member'; count: number } | null | undefined;
    refetch: () => unknown;
  };
}): ReactElement {
  const dialog = useOpening();
  const count = total.data?.count ?? 0;
  // While dates search across months, there is no month on screen to empty.
  const offered = total.data?.role === 'owner' && !isArchived && !filtered.isDated;

  return (
    <>
      {offered && (
        <Button
          variant="outline"
          leadingIcon={<Trash2 size={16} aria-hidden="true" />}
          disabled={count === 0}
          onClick={() => {
            // The count may be from a while ago.
            void total.refetch();
            dialog.show();
          }}
        >
          Delete All
        </Button>
      )}
      {/* Stays while a refusal takes the button away, to say why. */}
      {dialog.opening > 0 && (
        <DeleteAllDialog
          key={dialog.opening}
          open={dialog.open}
          groupId={groupId}
          month={month}
          records={records}
          count={count}
          onClose={dialog.close}
        />
      )}
    </>
  );
}
