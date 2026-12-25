import type { ReactElement } from 'react';
import { Alert } from './alert.tsx';

export const outOfDate = "Couldn't refresh. These figures may be out of date.";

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
  return <Alert action={{ label: 'Retry', onClick: onRetry }}>{stale ? outOfDate : message}</Alert>;
}
