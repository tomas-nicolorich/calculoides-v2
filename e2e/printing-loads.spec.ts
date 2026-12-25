// What a Print button prints when the month changed, or can't be loaded, since
// its page was.
import { expect } from '@playwright/test';
import { monthName } from '../src/calendar/months.ts';
import { test } from './app.ts';
import { archiveBeside, undoArchiveBeside } from './archiving.ts';
import { flatWithHistory } from './flat-with-history.ts';
import { failLoads, holdNextLoad, serverFunctions } from './loads.ts';
import { inDatabase } from './members-page.ts';
import { expectPrinted, print, watchPrintWindow } from './printing.ts';

const outOfDate = "Couldn't refresh. These figures may be out of date.";

test('a Print button loads the month first, and prints what came back', async ({ page, app }) => {
  const { groupId, last } = await flatWithHistory(page, app);
  await page.goto(`/history/${groupId}/${last}`);
  const button = page.getByRole('button', { name: 'Print Monthly Plan' });
  await expect(button).toBeVisible();
  // Changed somewhere else, while the page stays open.
  await inDatabase(app.databaseUrl, (client) =>
    client.query('update period_categories set amount_cents = 80000 where group_id = $1', [
      groupId,
    ]),
  );
  await watchPrintWindow(page);
  const release = await holdNextLoad(page);

  await button.click();

  await expect(page.getByRole('button', { name: 'Preparing…' })).toBeDisabled();
  await expect(page.locator('html')).not.toHaveAttribute('data-printed');
  release();
  await expect(expectPrinted(page, 'Monthly Plan')).resolves.toContain('€800.00');
  await expect(button).toBeEnabled();
});

test('no Monthly Report is printed of a month that was opened again', async ({ page, app }) => {
  const { groupId, last } = await flatWithHistory(page, app);
  await archiveBeside(page, groupId, last);
  await page.goto(`/history/${groupId}/${last}`);
  const report = page.getByRole('button', { name: 'Print Monthly Report' });
  await expect(report).toBeVisible();
  await undoArchiveBeside(page, groupId, last);
  await watchPrintWindow(page);

  await report.click();

  const reason = page.getByRole('alert');
  await expect(reason).toContainText(
    `${monthName(`${last}-01`)} is open again, so there is no Monthly Report to print.`,
  );
  await expect(report).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-printed');
  await reason.getByRole('button', { name: 'Dismiss' }).click();
  await expect(reason).toHaveCount(0);
});

test('a document that couldn’t be refreshed says so at its top', async ({ page, app }) => {
  const { groupId, last } = await flatWithHistory(page, app);
  await page.goto(`/history/${groupId}/${last}`);
  await expect(page.getByRole('button', { name: 'Print Monthly Plan' })).toBeVisible();
  const plan = page.getByRole('article', { name: 'Monthly Plan' });
  await failLoads(page);

  const printed = await print(page, 'Monthly Plan');

  expect(printed.startsWith(outOfDate)).toBe(true);
  // The browser's own menu prints the line too.
  await page.emulateMedia({ media: 'print' });
  await expect(plan.getByText(outOfDate)).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  await page.unroute(serverFunctions);
  await page.getByRole('button', { name: 'Reload data' }).click();
  await expect(plan.getByText(outOfDate)).toHaveCount(0);
});

test('a page left while its month loads opens no print window', async ({ page, app }) => {
  const { groupId, last } = await flatWithHistory(page, app);
  await page.goto(`/history/${groupId}/${last}`);
  const button = page.getByRole('button', { name: 'Print Monthly Plan' });
  await expect(button).toBeVisible();
  await watchPrintWindow(page);
  const release = await holdNextLoad(page);
  await button.click();
  await page.getByRole('main').getByRole('link', { name: 'History' }).click();
  await expect(page.getByRole('list', { name: 'Months' })).toBeVisible();

  const answered = page.waitForResponse((response) => response.request().method() === 'GET');
  release();
  await (await answered).finished();

  // The answer is in; give the page a turn to act on it.
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        setTimeout(resolve, 100);
      }),
  );
  await expect(page.locator('html')).not.toHaveAttribute('data-printed');
});
