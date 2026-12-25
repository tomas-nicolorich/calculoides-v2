// A month's page while it loads.
import type { ReactElement } from 'react';
import { Card } from '../ui/card.tsx';
import { Skeleton } from '../ui/skeleton.tsx';

export function MonthSkeleton(): ReactElement {
  return (
    <div className="space-y-6" data-testid="month-page-skeleton">
      <Card>
        <Skeleton className="h-16 w-full" />
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <Skeleton className="h-32 w-full" />
        </Card>
        <Card>
          <Skeleton className="h-32 w-full" />
        </Card>
      </div>
    </div>
  );
}
