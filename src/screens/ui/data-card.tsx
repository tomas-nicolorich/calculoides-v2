// A card that loads on its own: its title at once, then a skeleton until the data
// is there. A failed load has its Retry here, and older data stays under it.
import { useId } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Card } from './card.tsx';
import { LoadError } from './load-error.tsx';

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
  const heading = useId();
  let body: ReactNode = null;
  if (data !== null && data !== undefined) {
    body = children(data);
  } else if (!isError) {
    body = <div aria-hidden="true">{skeleton}</div>;
  }

  return (
    <section aria-labelledby={heading}>
      <Card>
        <div className="mb-4 flex min-h-7 items-center justify-between gap-3">
          <h2
            id={heading}
            className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"
          >
            {title}
          </h2>
          {action}
        </div>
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
      </Card>
    </section>
  );
}
