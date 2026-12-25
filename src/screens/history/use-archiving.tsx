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

export function useArchiving(
  groupId: string,
  month: string,
  page: FullMonth | null | undefined,
): {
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
  const loaded = page ?? null;
  const shared = { open: asked.open, groupId, month, onClose: asked.close };

  let dialog: ReactElement | null = null;
  // It stays while the page's button changes under it, to say what went wrong.
  if (asked.shown === 'archive') {
    dialog = (
      <ArchiveDialog
        key={asked.opening}
        {...shared}
        onArchived={() => {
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
          setJustArchived(false);
          asked.close();
        }}
      />
    );
  }

  return {
    button: loaded && <ArchiveButton month={month} page={loaded} onAsk={asked.show} />,
    message:
      justArchived && loaded?.isArchived === true ? (
        <Alert
          tone="success"
          action={{
            label: 'Undo',
            onClick: () => {
              asked.show('undo');
            },
          }}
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
