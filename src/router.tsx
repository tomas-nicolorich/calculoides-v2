import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen.ts';
import { PageSpinner } from './screens/ui/page-spinner.tsx';

export function getRouter(): ReturnType<typeof createRouter<typeof routeTree>> {
  return createRouter({ routeTree, defaultPendingComponent: PageSpinner });
}
