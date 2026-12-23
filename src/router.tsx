import { QueryClientProvider } from '@tanstack/react-query';
import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen.ts';
import { createQueryClient } from './screens/query-client.ts';
import { PageSpinner } from './screens/ui/page-spinner.tsx';
import { RouteError } from './screens/ui/route-error.tsx';

export function getRouter(): ReturnType<typeof createRouter<typeof routeTree>> {
  // One per router, and the server makes a router for each request.
  const queryClient = createQueryClient();
  return createRouter({
    routeTree,
    defaultPendingComponent: PageSpinner,
    defaultErrorComponent: RouteError,
    Wrap: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
}
