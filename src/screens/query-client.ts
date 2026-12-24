// The rules every screen loads and saves by (see "Loading and saving" in the spec).
import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { fetchCurrentUser } from '../server/accounts.functions.ts';
import { loginAddress } from './auth/return-to.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** A login can expire while a screen is open. A full load drops what was cached. */
async function leaveIfLoggedOut(): Promise<void> {
  try {
    if ((await fetchCurrentUser()) === null) {
      const { pathname, search, hash } = window.location;
      window.location.assign(loginAddress(`${pathname}${search}${hash}`));
    }
  } catch {
    // Without a connection, or with the server failing, nothing says the login
    // ended. So the screen stays, with its message and its Retry.
  }
}

function onError(): void {
  void leaveIfLoggedOut();
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 30 * SECOND,
        gcTime: 30 * MINUTE,
        retry: 1,
        // Without a connection a request fails, so that its screen can say so,
        // instead of waiting for one.
        networkMode: 'always',
        refetchOnReconnect: true,
      },
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}
