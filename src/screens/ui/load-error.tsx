import type { ReactElement } from 'react';
import { Alert } from './alert.tsx';

/**
 * A failed load, with its Retry. If older data is on screen it stays there, and
 * the message says that it may be out of date.
 */
export function LoadError({
  message,
  stale,
  onRetry,
}: {
  message: string;
  stale: boolean;
  onRetry: () => void;
}): ReactElement {
  return (
    <Alert action={{ label: 'Retry', onClick: onRetry }}>
      {stale ? "Couldn't refresh. These figures may be out of date." : message}
    </Alert>
  );
}
