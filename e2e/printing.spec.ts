// The Monthly Plan, and what the browser's own menu prints. Journey 5
// (archive.spec.ts) covers the Monthly Report.
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { monthAndYear } from '../src/calendar/months.ts';
import { test } from './app.ts';
import { archiveBeside } from './archiving.ts';
import { flatWithHistory } from './flat-with-history.ts';
import { inDatabase, makeOwner } from './members-page.ts';
import { print, printedRows } from './printing.ts';

/** `2026-03` as screens name it, "March 2026". */
const named = (month: string) => monthAndYear(`${month}-01`);

const plan = (page: Page) => page.getByRole('article', { name: 'Monthly Plan' });

const report = (page: Page) => page.getByRole('article', { name: 'Monthly Report' });

test('any Member prints a Monthly Plan for a month, even one without records', async ({
  page,
  app,
}) => {
  const { groupId, mel, first } = await flatWithHistory(page, app);
  // Ada, who is looking, is a Member from here on.
  await makeOwner(app.databaseUrl, groupId, mel);
  await page.goto(`/history/${groupId}/${first}`);
  await expect(page.getByRole('button', { name: 'Print Monthly Report' })).toHaveCount(0);

  await print(page, 'Monthly Plan');

  await page.emulateMedia({ media: 'print' });
  await expect(plan(page).getByRole('heading', { level: 1 })).toHaveText(named(first));
  await expect(printedRows(plan(page), 'Members')).toHaveText([
    'MemberIncomeIncome PercentageQuotaLeft after quota',
    'Ada€1,000.0050.0%€300.00€700.00',
    'Mel Member€1,000.0050.0%€300.00€700.00',
    'Total€2,000.00100.0%€600.00€1,400.00',
  ]);
  await expect(printedRows(plan(page), 'Budget Categories')).toHaveText([
    "CategoryAmountAda's quotaMel Member's quota",
    'Rent€600.00€300.00€300.00',
    'Total€600.00€300.00€300.00',
  ]);
  // A Plan is the month before any spending.
  await expect(plan(page).getByRole('region')).toHaveCount(2);
  await page.emulateMedia({ media: 'screen' });

  await page.goto(`/history/${groupId}`);
  await page.getByRole('list', { name: 'Months' }).getByRole('link').first().click();
  await expect(page.getByRole('button', { name: 'Print Monthly Plan' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print Monthly Report' })).toHaveCount(0);
});

test('the browser’s own print gives the month’s document, black on white', async ({
  page,
  app,
}) => {
  const { groupId, last } = await flatWithHistory(page, app);
  // Dark mode, as the User chose it.
  await page.evaluate(() => {
    localStorage.setItem('theme', 'dark');
  });

  await page.goto(`/history/${groupId}/${last}`);
  await expect(page.getByRole('button', { name: 'Print Monthly Plan' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  // Before it is archived, the Plan: before any Transfer.
  await expect(printedRows(plan(page), 'Members').nth(1)).toContainText('€300.00€700.00');
  await expect(plan(page)).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.getByRole('button')).toHaveCount(0);
  await page.emulateMedia({ media: 'screen' });

  await archiveBeside(page, groupId, last);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Print Monthly Report' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(report(page)).toBeVisible();
  await expect(plan(page)).toHaveCount(0);
  await page.emulateMedia({ media: 'screen' });

  // An open dialog stays off the paper.
  await page.getByRole('button', { name: 'Undo Archive' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Once a button has chosen, the menu prints the same again.
  await print(page, 'Monthly Plan');
  await page.emulateMedia({ media: 'print' });
  await expect(plan(page)).toBeVisible();
  await expect(report(page)).toHaveCount(0);

  // A page left open past midnight prints the day it is printed. The browser
  // says when the menu is about to print, which emulating paper doesn't.
  await page.clock.setFixedTime('2030-01-05T12:00:00Z');
  await page.evaluate(() => {
    globalThis.dispatchEvent(new Event('beforeprint'));
  });
  await expect(plan(page)).toContainText('Printed on 05 Jan 2030');
});

test('two Members with the same name each keep one column', async ({ page, app }) => {
  const { groupId, mel, last } = await flatWithHistory(page, app);
  await inDatabase(app.databaseUrl, (client) =>
    client.query("update users set name = 'Ada' where email = $1", [mel]),
  );
  await archiveBeside(page, groupId, last);
  await page.goto(`/history/${groupId}/${last}`);

  // One document after the other, as their tables differ.
  await print(page, 'Monthly Report');
  await print(page, 'Monthly Plan');
  await page.emulateMedia({ media: 'print' });
  await expect(printedRows(plan(page), 'Members')).toHaveText([
    'MemberIncomeIncome PercentageQuotaLeft after quota',
    'Ada€1,000.0050.0%€300.00€700.00',
    'Ada€1,000.0050.0%€300.00€700.00',
    'Total€2,000.00100.0%€600.00€1,400.00',
  ]);
  await expect(printedRows(plan(page), 'Budget Categories')).toHaveText([
    "CategoryAmountAda's quotaAda's quota",
    'Rent€600.00€300.00€300.00',
    'Total€600.00€300.00€300.00',
  ]);
});

test('another screen prints without the navigation, in light colours', async ({ page, app }) => {
  const { groupId } = await flatWithHistory(page, app);
  await page.evaluate(() => {
    localStorage.setItem('theme', 'dark');
  });
  await page.goto(`/dashboard/${groupId}`);
  await expect(page.getByRole('region', { name: 'Income Overview' })).toContainText('€1,000.00');

  await page.emulateMedia({ media: 'print' });

  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expect(page.getByRole('complementary')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Switch group' })).toHaveCount(0);
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveCSS(
    'color',
    'rgb(255, 255, 255)',
  );
});
