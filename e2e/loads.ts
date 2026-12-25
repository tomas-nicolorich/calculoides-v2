// A server that browser tests can't load from. Loads are the GET requests, so
// saves still work.
import type { Page } from '@playwright/test';

export const serverFunctions = '**/_serverFn/**';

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
