import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { test } from './app.ts';

function html(page: Page): ReturnType<Page['locator']> {
  return page.locator('html');
}

const dark = /(?:^| )dark(?: |$)/u;

test('the theme follows the device until the User chooses, then is remembered', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/login');
  await expect(html(page)).toHaveClass(dark);
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();

  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  await expect(html(page)).not.toHaveClass(dark);

  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(html(page)).toHaveClass(dark);
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');
  await page.reload();
  await expect(html(page)).toHaveClass(dark);
  await page.getByRole('link', { name: 'Sign Up' }).click();
  await expect(page).toHaveURL('/signup');
  await expect(html(page)).toHaveClass(dark);

  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await expect(html(page)).not.toHaveClass(dark);
});

declare global {
  /** What the page recorded while it loaded. */
  var themeRecord: {
    /** The background of each frame drawn with a body. */
    frames: string[];
    /** Every class `<html>` has been given. */
    classes: string[];
  };
}

test('a stored dark choice never shows light colours, from the first frame', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.addInitScript(() => {
    localStorage.setItem('theme', 'dark');
    const recorded = { frames: [] as string[], classes: [] as string[] };
    globalThis.themeRecord = recorded;
    new MutationObserver((changes) => {
      for (const change of changes) {
        if (change.target === document.documentElement) {
          recorded.classes.push(document.documentElement.className);
        }
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
    const record = (): void => {
      // `document.body` is null until the parser gets there, whatever its type says.
      const body = document.querySelector('body');
      if (body !== null) {
        recorded.frames.push(getComputedStyle(body).backgroundColor);
      }
      if (recorded.frames.length < 60) {
        requestAnimationFrame(record);
      }
    };
    requestAnimationFrame(record);
  });

  await page.goto('/signup', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => globalThis.themeRecord.frames.length >= 60);

  const recorded = await page.evaluate(() => globalThis.themeRecord);
  const settled = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.evaluate(() => {
    document.documentElement.classList.remove('dark');
  });
  const light = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  expect(settled).not.toBe(light);
  expect([...new Set(recorded.frames)]).toStrictEqual([settled]);
  expect(recorded.classes.length).toBeGreaterThan(0);
  expect(recorded.classes.filter((name) => !dark.test(name))).toStrictEqual([]);
});
