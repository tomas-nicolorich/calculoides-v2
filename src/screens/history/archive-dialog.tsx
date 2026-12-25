// Asks the Owner before a month is archived, with what it holds at this moment.
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { monthAndYear, monthName } from '../../calendar/months.ts';
import { periodTotals } from '../../calculations/period.ts';
import { formatMoney } from '../../money/money.ts';
import { submitArchive } from '../../server/archives.functions.ts';
import { monthRefusal } from '../month/month-refusal.ts';
import { fullMonthQuery, type FullMonth } from '../month/queries.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { QueryLoad } from '../ui/query-load.tsx';
import { Skeleton } from '../ui/skeleton.tsx';
import { useSave } from '../use-save.ts';
import { Balances } from './balances.tsx';

type Answer = Awaited<ReturnType<typeof submitArchive>>;

function explain(result: Answer): string | null {
  if (result.outcome === 'done') {
    return null;
  }
  if (result.outcome === 'not-ended') {
    return `${monthName(result.month)} hasn't ended, so it wasn't archived.`;
  }
  if (result.outcome === 'archived') {
    return `${monthName(result.month)} is archived already.`;
  }
  return monthRefusal(result);
}

const counted = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`;

/** Each Member's Settlement as it stands, and how many records the month has. */
function Figures({ data: { budget, expenses, transfers } }: { data: FullMonth }): ReactElement {
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <h3 className="text-sm font-medium text-slate-900 dark:text-white">Settlements</h3>
        <Balances budget={budget} />
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {counted(expenses.length, 'expense')}, {formatMoney(periodTotals(budget).spent)} in total,
        and {counted(transfers.length, 'transfer')}.
      </p>
    </div>
  );
}

function FiguresSkeleton(): ReactElement {
  return (
    <div className="space-y-3" data-testid="archive-skeleton">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-4 w-56" />
    </div>
  );
}

/** Give it a new `key` for each opening, so that it starts afresh. */
export function ArchiveDialog({
  open,
  groupId,
  month,
  onClose,
  onArchived,
}: {
  open: boolean;
  groupId: string;
  month: string;
  onClose: () => void;
  onArchived: () => void;
}): ReactElement {
  // Loaded again as the dialog opens: the page's copy may be from a while ago.
  const query = useQuery({ ...fullMonthQuery(groupId, month), refetchOnMount: 'always' });
  const figures = query.isFetchedAfterMount ? query.data : undefined;
  const { save, pending, blocked, failure } = useSave(
    (sent: { groupId: string; month: string }) => submitArchive({ data: sent }),
    { onDone: onArchived, explain },
  );

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={`Archive ${monthAndYear(month)}?`}
      description="Nobody can add, change or delete records in it afterwards. You can undo this at any time."
      pending={pending}
      onSubmit={() => {
        save({ groupId, month });
      }}
      failure={failure}
      submit={{
        label: 'Archive',
        pendingLabel: 'Archiving…',
        // Never on figures that may be out of date.
        disabled: blocked || query.isError || figures === undefined || figures === null,
      }}
    >
      <QueryLoad
        query={{ data: figures, isError: query.isError, refetch: query.refetch }}
        message="Couldn't load this month."
        skeleton={<FiguresSkeleton />}
      >
        {(data) => <Figures data={data} />}
      </QueryLoad>
    </FormDialog>
  );
}
