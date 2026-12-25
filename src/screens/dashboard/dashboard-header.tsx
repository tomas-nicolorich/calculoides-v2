// The Group's name, the month on screen with its Members, Reload and the quick
// add.
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { groupQuery } from '../groups/queries.ts';
import { MonthSelector } from '../month/month-selector.tsx';
import { monthMembersQuery } from '../month/queries.ts';
import { AddButton } from '../ui/add-button.tsx';
import { Avatar, AvatarGroup } from '../ui/avatar.tsx';
import { ReloadButton } from '../ui/reload-button.tsx';
import { Skeleton } from '../ui/skeleton.tsx';

export function DashboardHeader({
  groupId,
  month,
  onSelectMonth,
  onAddExpense,
}: {
  groupId: string;
  month: string;
  onSelectMonth: (month: string) => void;
  /** Left out where the month takes nothing new. */
  onAddExpense?: () => void;
}): ReactElement {
  // The page says when this one fails.
  const { data: group, isError: groupFailed } = useQuery(groupQuery(groupId));
  // Shares its load with the Income Overview, which says when it fails.
  const { data: counted, isError } = useQuery(monthMembersQuery(groupId, month));
  const count = counted?.members.length;

  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-4">
      <div className="min-w-0 max-w-full">
        {group === undefined || group === null ? (
          !groupFailed && <Skeleton className="h-9 w-56" data-testid="group-skeleton" />
        ) : (
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white [overflow-wrap:anywhere]">
            {group.name}
          </h1>
        )}
        <div className="mt-1 flex h-5 items-center text-sm text-slate-500 dark:text-slate-400">
          {count === undefined ? (
            !isError && <Skeleton className="h-4 w-40" />
          ) : (
            <p>
              Shared budget · {count} {count === 1 ? 'member' : 'members'}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <MonthSelector
          groupId={groupId}
          months={group?.months.map((kept) => kept.month)}
          selected={month}
          onSelect={onSelectMonth}
        />
        <ReloadButton queryKey={groupQuery(groupId).queryKey} />
      </div>

      <div className="ml-auto flex items-center gap-3">
        {counted !== undefined && counted !== null && (
          <div className="hidden sm:block">
            <AvatarGroup max={3}>
              {counted.members.map((member, index) => (
                <Avatar key={member.id} name={member.name} colorIndex={index} />
              ))}
            </AvatarGroup>
          </div>
        )}
        {onAddExpense !== undefined && <AddButton label="Add Expense" onClick={onAddExpense} />}
      </div>
    </header>
  );
}
