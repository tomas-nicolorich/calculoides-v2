// The dialog that records a Transfer from a Member's row in a category.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { startingDate } from '../records/record-date.ts';
import { useRecordMonth } from '../records/use-record-month.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { LoadError } from '../ui/load-error.tsx';
import {
  transferChoices,
  transferDraftOf,
  transferFieldsOf,
  type TransferDraft,
} from './transfer-draft.ts';
import { TransferFields } from './transfer-fields.tsx';
import { useTransferSave } from './use-transfer-save.ts';

interface Named {
  id: string;
  name: string;
}

/** One opening of the dialog. */
interface Opened {
  open: boolean;
  /** Counts the openings, so that each one starts afresh. */
  opening: number;
  /** Chosen when it opens, so that trying again can't record it twice. */
  transferId: string;
  category: Named;
  /** Whose row it was opened from. */
  giver: Named;
  /** Where the date starts. */
  date: string;
}

function TransferDialog({
  groupId,
  opened: { open, transferId, category, giver, date },
  onClose,
}: {
  groupId: string;
  opened: Opened;
  onClose: () => void;
}): ReactElement {
  const [draft, setDraft] = useState(() => transferDraftOf(giver, date));
  const record = useRecordMonth(groupId, draft.date);
  const { budget, month } = record;
  const choices = transferChoices(draft, category, { budget: budget.data, month });
  const fields = record.isArchived ? null : transferFieldsOf(draft, choices);
  const saving = useTransferSave({ group: record.group, onDone: onClose });
  const [first] = draft.giverName.trim().split(/\s+/u);

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title="Transfer Budget"
      description={`Move budget from ${first}'s share of ${category.name} to another member.`}
      pending={saving.pending}
      onSubmit={() => {
        if (fields !== null) {
          saving.save({ groupId, transferId, ...fields });
        }
      }}
      failure={saving.failure}
      submit={{
        label: 'Send Transfer',
        variant: 'transfer',
        disabled: saving.blocked || fields === null,
      }}
    >
      {budget.isError && (
        <LoadError
          message="Couldn't load the figures of this month."
          stale={budget.data !== undefined}
          onRetry={() => void budget.refetch()}
        />
      )}
      <TransferFields
        draft={draft}
        choices={choices}
        isLoading={budget.data === undefined && !budget.isError}
        month={month}
        dates={record.dates}
        dateProblem={record.dateProblem}
        pending={saving.pending}
        onChange={(changed: Partial<TransferDraft>) => {
          setDraft((before) => ({ ...before, ...changed }));
        }}
      />
    </FormDialog>
  );
}

export function useTransferDialog(
  groupId: string,
  /** The month on screen, which the date follows. */
  month: string,
): {
  record: (category: Named, giver: Named) => void;
  /** Goes anywhere in the screen. */
  dialog: ReactElement | null;
} {
  // Kept after closing, so that the closing dialog keeps what it shows.
  const [opened, setOpened] = useState<Opened | null>(null);

  return {
    record: (category, giver) => {
      setOpened((before) => ({
        open: true,
        opening: (before?.opening ?? 0) + 1,
        transferId: crypto.randomUUID(),
        category,
        giver,
        date: startingDate(month),
      }));
    },
    dialog:
      opened === null ? null : (
        <TransferDialog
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
