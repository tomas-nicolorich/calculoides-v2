import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LoadError } from '../ui/load-error.tsx';
import { Skeleton } from '../ui/skeleton.tsx';
import { NoAccess } from './no-access.tsx';
import { groupQuery } from './queries.ts';

/** A Group's page, at the Dashboard's address until that screen is built. */
export function GroupPage({ groupId }: { groupId: string }): ReactElement {
  const { data: group, isError, refetch } = useQuery(groupQuery(groupId));

  let content: ReactElement | null = null;
  if (group === null) {
    content = <NoAccess />;
  } else if (group !== undefined) {
    content = (
      <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white [overflow-wrap:anywhere]">
        {group.name}
      </h1>
    );
  } else if (!isError) {
    content = <Skeleton className="h-9 w-56" data-testid="group-skeleton" />;
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-8">
      {isError && (
        <LoadError
          message="Couldn't load this Group."
          stale={group !== undefined}
          onRetry={() => void refetch()}
        />
      )}
      {content}
    </div>
  );
}
