// Archive and "Undo Archive" on a month's page, which only the Owner is offered,
// and the message right after archiving.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Archive, Undo2 } from 'lucide-react';
import { monthAndYear, monthName } from '../../calendar/months.ts';
import type { FullMonth } from '../month/queries.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { useOpening } from '../use-opening.ts';
import { ArchiveDialog } from './archive-dialog.tsx';
import { UndoArchiveDialog } from './undo-archive-dialog.tsx';

type Asked = 'archive' | 'undo';

/** The page's one button for this, or nothing: the current month has none. */
function ArchiveButton({
  month,
  page: { budget, isCurrent, isArchived },
  onAsk,
}: {
  month: string;
  page: FullMonth;
  onAsk: (asked: Asked) => void;
}): ReactElement | null {
  if (budget.role !== 'owner' || isCurrent) {
    return null;
  }
  if (isArchived) {
    return (
      <Button
        variant="outline"
        leadingIcon={<Undo2 size={16} aria-hidden="true" />}
        onClick={() => {
          onAsk('undo');
        }}
      >
        Undo Archive
      </Button>
    );
  }
  return (
    <Button
      leadingIcon={<Archive size={16} aria-hidden="true" />}
      onClick={() => {
        onAsk('archive');
      }}
    >
      Archive {monthName(month)}
    </Button>
  );
}

/**
 * Whether the month is archived, going by what the server said it did last until
 * a newer load answers: a reload that fails leaves the month from before.
 */
function useConfirmed({
  data,
  dataUpdatedAt,
}: {
  data: FullMonth | null | undefined;
  dataUpdatedAt: number;
}) {
  const [confirmed, setConfirmed] = useState<{ isArchived: boolean; loadedAt: number } | null>(
    null,
  );
  let shown = data ?? undefined;
  if (shown !== undefined && confirmed?.loadedAt === dataUpdatedAt) {
    shown = { ...shown, isArchived: confirmed.isArchived };
  }
  const confirm = (isArchived: boolean): void => {
    setConfirmed({ isArchived, loadedAt: dataUpdatedAt });
  };
  return [shown, confirm] as const;
}

export function useArchiving(
  groupId: string,
  month: string,
  loadedMonth: Parameters<typeof useConfirmed>[0],
): {
  /** The month, saying whether it is archived as far as anyone knows. */
  page: FullMonth | undefined;
  /** For the page's header. */
  button: ReactElement | null;
  /** For under the header. */
  message: ReactElement | null;
  /** Goes anywhere on the page. */
  dialog: ReactElement | null;
} {
  const asked = useOpening<Asked>();
  // The message stays until it is dismissed, or the page is left.
  const [justArchived, setJustArchived] = useState(false);
  const [page, confirm] = useConfirmed(loadedMonth);
  const shared = { open: asked.open, groupId, month, onClose: asked.close };
  const undo = {
    label: 'Undo',
    onClick: () => {
      asked.show('undo');
    },
  };

  let dialog: ReactElement | null = null;
  // It stays while the page's button changes under it, to say what went wrong.
  if (asked.shown === 'archive') {
    dialog = (
      <ArchiveDialog
        key={asked.opening}
        {...shared}
        onArchived={() => {
          confirm(true);
          setJustArchived(true);
          asked.close();
        }}
      />
    );
  } else if (asked.shown === 'undo') {
    dialog = (
      <UndoArchiveDialog
        key={asked.opening}
        {...shared}
        onUndone={() => {
          confirm(false);
          setJustArchived(false);
          asked.close();
        }}
      />
    );
  }

  return {
    page,
    button:
      page === undefined ? null : <ArchiveButton month={month} page={page} onAsk={asked.show} />,
    message:
      justArchived && page?.isArchived === true ? (
        <Alert
          tone="success"
          action={page.budget.role === 'owner' ? undo : undefined}
          onDismiss={() => {
            setJustArchived(false);
          }}
        >
          {monthAndYear(month)} is archived.
        </Alert>
      ) : null,
    dialog,
  };
}
