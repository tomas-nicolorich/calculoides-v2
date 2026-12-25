import { useState } from 'react';
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Pencil } from 'lucide-react';
import { monthMembersQuery, type MonthState } from '../month/queries.ts';
import { DataCard } from '../ui/data-card.tsx';
import { IconButton } from '../ui/icon-button.tsx';
import { useOpening } from '../use-opening.ts';
import { CorrectIncomesDialog } from './correct-incomes-dialog.tsx';
import { IncomeEditor } from './income-editor.tsx';
import { IncomeSkeleton, IncomeSummary } from './income-summary.tsx';

/** The card's pencil, which opens the form for the month on screen. */
function Start({ label, onClick }: { label: string; onClick: () => void }): ReactElement {
  return (
    <IconButton size="sm" aria-label={label} onClick={onClick}>
      <Pencil size={14} aria-hidden="true" />
    </IconButton>
  );
}

/**
 * The month's incomes, with the form that changes them in the current month, and
 * the Owner's correction in a past Open Period.
 */
export function IncomeOverview({
  groupId,
  month,
  state,
}: {
  groupId: string;
  month: string;
  state: MonthState;
}): ReactElement {
  // The month the form is for, or `null` without one. It stays when that month
  // ends, so that the form and what it says stay too.
  const [editing, setEditing] = useState<string | null>(null);
  const query = useQuery(monthMembersQuery(groupId, editing ?? month));
  const correction = useOpening();
  const loaded = query.data ?? null;

  let action: ReactElement | null = null;
  if (loaded !== null && state === 'current' && editing === null) {
    action = (
      <Start
        label="Edit incomes"
        onClick={() => {
          setEditing(month);
        }}
      />
    );
  } else if (state === 'past-open' && loaded?.role === 'owner') {
    action = (
      <Start
        label="Correct incomes"
        onClick={() => {
          correction.show();
        }}
      />
    );
  }

  return (
    <>
      <DataCard
        title="Income Overview"
        action={action}
        query={query}
        message="Couldn't load the incomes."
        skeleton={<IncomeSkeleton />}
      >
        {({ role, members, results }) =>
          editing === null ? (
            <IncomeSummary members={members} results={results} />
          ) : (
            <IncomeEditor
              groupId={groupId}
              month={editing}
              isOwner={role === 'owner'}
              members={members}
              onClose={() => {
                setEditing(null);
              }}
            />
          )
        }
      </DataCard>
      {/* Outside the check of who may open it, so that a refusal stays on screen. */}
      {loaded !== null && (
        <CorrectIncomesDialog
          key={correction.opening}
          open={correction.open}
          groupId={groupId}
          month={month}
          members={loaded.members}
          onClose={correction.close}
        />
      )}
    </>
  );
}
