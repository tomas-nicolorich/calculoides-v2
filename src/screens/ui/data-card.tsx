// A card that loads on its own: its title at once, then what `QueryLoad` shows.
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { QueryLoad } from './query-load.tsx';
import { TitledCard } from './titled-card.tsx';

export function DataCard<Data>({
  title,
  action,
  query,
  message,
  skeleton,
  children,
}: ComponentProps<typeof QueryLoad<Data>> & {
  title: string;
  /** Beside the title. */
  action?: ReactNode;
}): ReactElement {
  return (
    <TitledCard title={title} action={action}>
      {/* Room between a failed load's message and the older data under it. */}
      <div className="space-y-4">
        <QueryLoad
          query={query}
          message={message}
          skeleton={<div aria-hidden="true">{skeleton}</div>}
        >
          {(data) => <div>{children(data)}</div>}
        </QueryLoad>
      </div>
    </TitledCard>
  );
}
