import { useState } from 'react';
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Pencil } from 'lucide-react';
import { monthMembersQuery } from '../month/queries.ts';
import { DataCard } from '../ui/data-card.tsx';
import { IconButton } from '../ui/icon-button.tsx';
import { IncomeEditor } from './income-editor.tsx';
import { IncomeSkeleton, IncomeSummary } from './income-summary.tsx';

/** The month's incomes, and in the current month the form that changes them. */
export function IncomeOverview({
  groupId,
  month,
  isCurrent,
}: {
  groupId: string;
  month: string;
  isCurrent: boolean;
}): ReactElement {
  const query = useQuery(monthMembersQuery(groupId, month));
  const [editing, setEditing] = useState(false);
  const canStart = isCurrent && !editing && query.data !== undefined && query.data !== null;

  return (
    <DataCard
      title="Income Overview"
      action={
        canStart ? (
          <IconButton
            size="sm"
            aria-label="Edit incomes"
            onClick={() => {
              setEditing(true);
            }}
          >
            <Pencil size={14} aria-hidden="true" />
          </IconButton>
        ) : null
      }
      query={query}
      message="Couldn't load the incomes."
      skeleton={<IncomeSkeleton />}
    >
      {({ role, members }) =>
        editing ? (
          <IncomeEditor
            groupId={groupId}
            month={month}
            isOwner={role === 'owner'}
            members={members}
            onClose={() => {
              setEditing(false);
            }}
          />
        ) : (
          <IncomeSummary members={members} />
        )
      }
    </DataCard>
  );
}
