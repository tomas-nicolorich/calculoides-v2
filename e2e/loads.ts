// A server that browser tests can't load from. Loads are the GET requests, so
// saves still work.
import type { Page } from '@playwright/test';

export const serverFunctions = '**/_serverFn/**';

/**
 * The next load waits until the function returned is called. Later ones don't,
 * such as the login check that a change of screen waits for.
 */
export async function holdNextLoad(page: Page): Promise<() => void> {
  const released = Promise.withResolvers<null>();
  await page.route(
    serverFunctions,
    async (route) => {
      await released.promise;
      await route.continue();
    },
    { times: 1 },
  );
  return () => {
    released.resolve(null);
  };
}

/** Every load fails from here on, until `page.unroute(serverFunctions)`. */
export async function failLoads(page: Page): Promise<void> {
  await page.route(serverFunctions, async (route) => {
    if (route.request().method() === 'GET') {
      await route.abort();
      return;
    }
    await route.continue();
  });
}
