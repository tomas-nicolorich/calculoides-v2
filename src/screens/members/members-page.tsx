import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { NoAccess } from '../groups/no-access.tsx';
import { LoadError } from '../ui/load-error.tsx';
import { MemberListSkeleton } from './member-list.tsx';
import { MembersSections } from './members-sections.tsx';
import { membersQuery } from './queries.ts';

export function MembersPage({ groupId }: { groupId: string }): ReactElement {
  const { data: page, isError, refetch } = useQuery(membersQuery(groupId));

  let content: ReactElement | null = null;
  if (page === null) {
    content = <NoAccess />;
  } else if (page !== undefined) {
    content = <MembersSections groupId={groupId} page={page} />;
  } else if (!isError) {
    content = <MemberListSkeleton />;
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
        Members
      </h1>
      {isError && (
        <LoadError
          message="Couldn't load the Members."
          stale={page !== undefined}
          onRetry={() => void refetch()}
        />
      )}
      {content}
    </div>
  );
}
