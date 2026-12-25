// A card that loads on its own: its title at once, then a skeleton until the data
// is there. A failed load has its Retry here, and older data stays under it.
import type { ReactElement, ReactNode } from 'react';
import { LoadError } from './load-error.tsx';
import { TitledCard } from './titled-card.tsx';

/** What a `useQuery` gives. `null` data is a copy that says there is nothing to show. */
interface Loaded<Data> {
  data: Data | null | undefined;
  isError: boolean;
  refetch: () => unknown;
}

export function DataCard<Data>({
  title,
  action,
  query,
  message,
  skeleton,
  children,
}: {
  title: string;
  /** Beside the title. */
  action?: ReactNode;
  query: Loaded<Data>;
  /** What to say when the first load fails. */
  message: string;
  /** In the shape of the body. */
  skeleton: ReactNode;
  children: (data: Data) => ReactNode;
}): ReactElement {
  const { data, isError, refetch } = query;
  let body: ReactNode = null;
  if (data !== null && data !== undefined) {
    body = children(data);
  } else if (!isError) {
    body = <div aria-hidden="true">{skeleton}</div>;
  }

  return (
    <TitledCard title={title} action={action}>
      {isError && (
        <div className={body === null ? undefined : 'mb-4'}>
          <LoadError
            message={message}
            stale={data !== null && data !== undefined}
            onRetry={() => void refetch()}
          />
        </div>
      )}
      {body}
    </TitledCard>
  );
}
