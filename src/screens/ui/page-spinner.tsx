import type { ReactElement } from 'react';
import { Spinner } from './spinner.tsx';

/** Shown while a route checks who is logged in, before any page shell applies. */
export function PageSpinner(): ReactElement {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <Spinner size="lg" />
    </div>
  );
}
