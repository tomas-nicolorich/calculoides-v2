// Slows down or fails chosen answers of the app's server functions.
import type { Page, Route } from '@playwright/test';

export const serverFunctions = '**/_serverFn/**';

/**
 * Lets every request to the server go through, except those whose answer holds
 * `word`, until `stop`. `failed` says how many it has failed. It stays in place:
 * `unroute` would cut off the check of who is logged in, which follows a failed
 * load, while it was still on its way.
 */
export async function failAnswersWith(page: Page, word: string) {
  let failed = 0;
  let failing = true;
  await page.route(serverFunctions, async (route: Route) => {
    const response = await route.fetch();
    if (failing && (await response.text()).includes(word)) {
      failed += 1;
      await route.abort();
      return;
    }
    await route.fulfill({ response });
  });
  return {
    failed: () => failed,
    stop: () => {
      failing = false;
    },
  };
}

/** Holds back the answers that hold `word` until the returned function is called. */
export async function holdAnswersWith(page: Page, word: string): Promise<() => void> {
  const release = Promise.withResolvers<void>();
  await page.route(serverFunctions, async (route) => {
    const response = await route.fetch();
    if ((await response.text()).includes(word)) {
      await release.promise;
    }
    await route.fulfill({ response });
  });
  return () => {
    release.resolve();
  };
}
