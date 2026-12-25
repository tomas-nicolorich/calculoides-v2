// The History list, a month's page, and the ways to them.
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { monthAndYear } from '../src/calendar/months.ts';
import { test } from './app.ts';
import { flatWithHistory } from './flat-with-history.ts';
import { createGroup } from './members-page.ts';

const region = (page: Page, name: string) => page.getByRole('region', { name });

const months = (page: Page) => page.getByRole('list', { name: 'Months' }).getByRole('listitem');

/** `2026-03` as screens name it, "March 2026". */
const named = (month: string) => monthAndYear(`${month}-01`);

test('History lists every month, and each has a page with all it holds', async ({ page, app }) => {
  const { groupId, last, first } = await flatWithHistory(page, app);
  await page.goto(`/dashboard/${groupId}`);

  await page.getByRole('link', { name: 'History' }).click();

  await expect(page).toHaveURL(`/history/${groupId}`);
  await expect(months(page)).toHaveText([
    /€0\.00 of €600\.00Current$/u,
    new RegExp(`^${named(last)}€1\\.00 of €600\\.00To archive$`, 'u'),
    new RegExp(`^${named(first)}€0\\.00 of €600\\.00No records$`, 'u'),
  ]);

  await months(page).nth(1).getByRole('link').click();

  await expect(page).toHaveURL(`/history/${groupId}/${last}`);
  await expect(page.getByRole('heading', { level: 1, name: named(last) })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Budget€600.00Spent€1.00Unspent€599.00');
  // Mel's €100 went to Ada, who then has €400 of Rent.
  await expect(region(page, 'Balances so far').getByRole('listitem')).toHaveText([
    /AdaPaid €1\.00 of €400\.00€399\.00under quota/u,
    /Mel MemberPaid €0\.00 of €200\.00€200\.00under quota/u,
  ]);
  await expect(region(page, 'Who pays whom').getByRole('list', { name: 'Payments' })).toHaveText(
    /Mel.*to.*You.*€0\.33/u,
  );
  const categories = region(page, 'Budget Categories');
  await categories.getByRole('button', { name: /^Rent €1\.00 of €600\.00/u }).click();
  await expect(categories.getByRole('list', { name: 'Rent per Member' })).toContainText('€400.00');
  // Nothing on the page changes the month.
  await expect(categories.getByRole('button')).toHaveCount(1);
  await expect(categories.getByRole('link')).toHaveCount(0);
  const expenses = region(page, 'Expenses').getByRole('table');
  await expect(expenses.getByRole('row')).toHaveText([
    'ExpenseCategoryPaid byAmount',
    /Deposit.*Rent.*Ada.*€1\.00/u,
  ]);
  const transfers = region(page, 'Transfers').getByRole('table');
  await expect(transfers.getByRole('row').nth(1)).toHaveText(/Rent.*Mel.*to.*Ada.*€100\.00/u);
  await expect(region(page, 'Transfers').getByRole('button')).toHaveCount(0);

  await page.getByRole('link', { name: 'History' }).first().click();
  await months(page).nth(2).getByRole('link').click();
  await expect(page.getByText(`No expenses in ${named(first)}.`)).toBeVisible();
  await expect(page.getByText(`No transfers in ${named(first)}.`)).toBeVisible();
});

test('the month selector leads to History, and another Group opens at its list', async ({
  page,
  app,
}) => {
  const { groupId, last } = await flatWithHistory(page, app);
  await page.goto('/groups');
  const other = await createGroup(page, 'House');
  await page.goto(`/expenses/${groupId}?month=${last}`);

  await page.getByRole('button', { name: `${named(last)}, choose a month` }).click();
  await page.getByRole('menuitem', { name: 'See all months' }).click();

  // The month chosen stays chosen.
  await expect(page).toHaveURL(`/history/${groupId}?month=${last}`);
  await months(page).nth(1).getByRole('link').click();
  await expect(page).toHaveURL(`/history/${groupId}/${last}?month=${last}`);
  await page.getByRole('button', { name: 'Switch group' }).click();
  await page.getByRole('menuitem', { name: 'House' }).click();

  await expect(page).toHaveURL(`/history/${other}?month=${last}`);
  await expect(months(page)).toHaveCount(1);
});

test('a month the Group does not have leads to its History list', async ({ page, app }) => {
  const { groupId } = await flatWithHistory(page, app);

  for (const month of ['2000-01', 'soon']) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one page at a time
    await page.goto(`/history/${groupId}/${month}`);
    // oxlint-disable-next-line eslint/no-await-in-loop -- one page at a time
    await expect(page).toHaveURL(`/history/${groupId}`);
  }
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('History is a tab, and a month shows its records', async ({ page, app }) => {
    const { groupId, last } = await flatWithHistory(page, app);
    await page.goto(`/dashboard/${groupId}`);

    await page
      .getByRole('navigation', { name: 'Tabs' })
      .getByRole('link', { name: 'History' })
      .tap();
    await months(page).nth(1).getByRole('link').tap();

    await expect(page).toHaveURL(`/history/${groupId}/${last}`);
    await expect(page.getByRole('list', { name: 'Expenses' })).toContainText('Deposit');
    await expect(page.getByRole('list', { name: 'Transfers' })).toContainText('€100.00');
    await expect(region(page, 'Transfers').getByRole('button')).toHaveCount(0);
  });
});
