import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Button } from '../ui/button.tsx';
import { Card } from '../ui/card.tsx';
import { LoadError } from '../ui/load-error.tsx';
import { Skeleton } from '../ui/skeleton.tsx';
import { groupQuery } from './queries.ts';

/** The same for a Group that doesn't exist and one that isn't the User's. */
function NoAccess(): ReactElement {
  const navigate = useNavigate();
  return (
    <Card className="py-12 text-center">
      <p className="text-slate-500 dark:text-slate-400 mb-6">
        This Group doesn&apos;t exist or you no longer have access
      </p>
      <Button variant="cta" onClick={() => void navigate({ to: '/groups' })}>
        Go to Groups
      </Button>
    </Card>
  );
}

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
