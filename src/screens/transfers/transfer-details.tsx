// A Transfer's details, and the question before deleting it. Nothing edits one.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Trash2 } from 'lucide-react';
import { formatMoney } from '../../money/money.ts';
import { Button } from '../ui/button.tsx';
import { FormDialog } from '../ui/form-dialog.tsx';
import { ResponsiveDialog } from '../ui/responsive-dialog.tsx';
import type { ListedTransfer } from './queries.ts';
import { TransferCategory, TransferPair } from './transfer-parts.tsx';
import { useTransferDeletion } from './use-transfer-save.ts';

/** One opening of the dialog. */
interface Opened {
  open: boolean;
  /** Counts the openings, so that each one starts afresh. */
  opening: number;
  /** As it was when the dialog opened. */
  transfer: ListedTransfer;
  /** It opens by asking whether to delete. */
  deleting: boolean;
}

function Details({
  open,
  transfer,
  onClose,
  onDelete,
}: {
  open: boolean;
  transfer: ListedTransfer;
  onClose: () => void;
  onDelete: () => void;
}): ReactElement {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
      title="Transfer Details"
    >
      <div className="space-y-4">
        <div className="flex">
          <TransferCategory transfer={transfer} />
        </div>
        <div className="flex text-sm text-slate-600 dark:text-slate-300">
          <TransferPair giver={transfer.giver} receiver={transfer.receiver} isFull />
        </div>
        <p className="font-mono text-2xl font-semibold text-slate-900 tnum dark:text-white">
          {formatMoney(transfer.amountCents)}
        </p>
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Close
          </Button>
          {transfer.canDelete && (
            <Button
              variant="transfer"
              className="flex-1"
              leadingIcon={<Trash2 size={16} aria-hidden="true" />}
              onClick={onDelete}
            >
              Delete Transfer
            </Button>
          )}
        </div>
      </div>
    </ResponsiveDialog>
  );
}

/** Give it a new `key` for each opening, so that it starts afresh. */
function TransferDetails({
  groupId,
  opened: { open, transfer, deleting },
  onClose,
}: {
  groupId: string;
  opened: Opened;
  onClose: () => void;
}): ReactElement {
  const [confirming, setConfirming] = useState(deleting);
  const deletion = useTransferDeletion(onClose);

  if (!confirming) {
    return (
      <Details
        open={open}
        transfer={transfer}
        onClose={onClose}
        onDelete={() => {
          setConfirming(true);
        }}
      />
    );
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      // Back to the details it came from, or closed if it came from the list.
      onCancel={
        deleting
          ? undefined
          : () => {
              setConfirming(false);
            }
      }
      title="Delete Transfer"
      description="Are you sure you want to delete this transfer? This action cannot be undone."
      pending={deletion.pending}
      onSubmit={() => {
        deletion.save({ groupId, transferId: transfer.id });
      }}
      failure={deletion.failure}
      submit={{
        label: 'Delete Transfer',
        pendingLabel: 'Deleting…',
        variant: 'transfer',
        disabled: deletion.blocked,
      }}
    />
  );
}

export function useTransferDetails(groupId: string): {
  show: (transfer: ListedTransfer) => void;
  remove: (transfer: ListedTransfer) => void;
  /** Goes anywhere in the screen. */
  dialog: ReactElement | null;
} {
  // Kept after closing, so that the closing dialog keeps what it shows.
  const [opened, setOpened] = useState<Opened | null>(null);

  function openWith(transfer: ListedTransfer, deleting: boolean): void {
    setOpened((before) => ({
      open: true,
      opening: (before?.opening ?? 0) + 1,
      transfer,
      deleting,
    }));
  }

  return {
    show: (transfer) => {
      openWith(transfer, false);
    },
    remove: (transfer) => {
      openWith(transfer, true);
    },
    dialog:
      opened === null ? null : (
        <TransferDetails
          key={opened.opening}
          groupId={groupId}
          opened={opened}
          onClose={() => {
            setOpened((before) => before && { ...before, open: false });
          }}
        />
      ),
  };
}
