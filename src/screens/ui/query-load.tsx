// The load of a part of a page: its skeleton, then what it holds. A failed load
// has its Retry, and older data stays under it. `DataCard` puts it in a card.
import type { ReactElement, ReactNode } from 'react';
import { LoadError } from './load-error.tsx';

export function QueryLoad<Data>({
  query: { data, isError, refetch },
  message,
  skeleton,
  children,
}: {
  /** What a `useQuery` gives. `null` data says there is nothing to show. */
  query: { data: Data | null | undefined; isError: boolean; refetch: () => unknown };
  /** What to say when the first load fails. */
  message: string;
  skeleton: ReactNode;
  children: (data: Data) => ReactNode;
}): ReactElement {
  const loaded = data !== null && data !== undefined;
  return (
    <>
      {isError && <LoadError message={message} stale={loaded} onRetry={() => void refetch()} />}
      {!loaded && !isError && skeleton}
      {loaded && children(data)}
    </>
  );
}
