// Archiving a month and undoing it, and what the other screens say about both.
// What an Archive saves and refuses is tested on the server.
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { monthAndYear, monthName, shortDate } from '../src/calendar/months.ts';
import { today } from '../src/calendar/today.ts';
import { test } from './app.ts';
import { archiveBeside, undoArchiveHere } from './archiving.ts';
import { flatWithHistory } from './flat-with-history.ts';
import { failLoads, serverFunctions } from './loads.ts';
import { makeOwner } from './members-page.ts';
import { print, printedRows } from './printing.ts';
import { expensesInDatabase } from './records-in-database.ts';

/** `2026-03` as screens name it, "March 2026". */
const named = (month: string) => monthAndYear(`${month}-01`);

/** "Review March", with the year when it isn't this one. */
const review = (month: string) => new RegExp(`^Review ${monthName(`${month}-01`)}( \\d{4})?$`, 'u');

const region = (page: Page, name: string) => page.getByRole('region', { name });

const waiting = (page: Page) => region(page, 'Months to archive');

const addButtons = (page: Page) => page.getByRole('button', { name: /^Add /u });

test('the Owner reviews a month, archives it, and undoes it', async ({ page, app }) => {
  const { groupId, last } = await flatWithHistory(page, app);
  await page.goto(`/dashboard/${groupId}`);
  // The month without records isn't waiting.
  await expect(waiting(page)).toContainText('1 past month still needs archiving.');
  await expect(waiting(page).getByRole('link')).toHaveCount(1);
  await waiting(page)
    .getByRole('link', { name: review(last) })
    .click();

  await expect(page).toHaveURL(`/history/${groupId}/${last}`);
  await page.getByRole('button', { name: `Archive ${monthName(`${last}-01`)}` }).click();
  const dialog = page.getByRole('dialog', { name: `Archive ${named(last)}?` });
  await expect(dialog).toContainText(
    'Nobody can add, change or delete records in it afterwards. You can undo this at any time.',
  );
  await expect(dialog.getByRole('listitem')).toHaveText([
    /AdaPaid €1\.00 of €400\.00€399\.00under quota/u,
    /Mel MemberPaid €0\.00 of €200\.00€200\.00under quota/u,
  ]);
  await expect(dialog).toContainText('1 expense, €1.00 in total, and 1 transfer.');
  await dialog.getByRole('button', { name: 'Archive', exact: true }).click();

  await expect(page.getByRole('dialog')).toBeHidden();
  const message = page.getByRole('alert').filter({ hasText: `${named(last)} is archived.` });
  await expect(message).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Archived');
  await expect(region(page, 'Settlements').getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('button', { name: /^Archive /u })).toHaveCount(0);

  // "Undo" in the message asks as "Undo Archive" does.
  await message.getByRole('button', { name: 'Undo' }).click();
  const asked = page.getByRole('dialog', { name: `Undo the Archive of ${named(last)}?` });
  await expect(asked).toContainText(
    'its Settlements are deleted. Archiving it again calculates new ones. Monthly Reports someone already printed may no longer match.',
  );
  await asked.getByRole('button', { name: 'Cancel' }).click();
  await message.getByRole('button', { name: 'Dismiss' }).click();
  await expect(message).toHaveCount(0);

  await page.getByRole('link', { name: 'History' }).first().click();
  const row = page.getByRole('list', { name: 'Months' }).getByRole('listitem').nth(1);
  await expect(row).toContainText('Archived');
  await expect(row).toContainText('Ada: €399.00 under quota');
  await expect(row).toContainText('Mel Member: €200.00 under quota');
  await row.getByRole('link').click();

  await print(page, 'Monthly Report');
  await page.emulateMedia({ media: 'print' });
  const report = page.getByRole('article', { name: 'Monthly Report' });
  await expect(report).toContainText('Flat');
  await expect(report.getByRole('heading', { level: 1 })).toHaveText(named(last));
  await expect(report).toContainText(`Printed on ${shortDate(today())}`);
  await expect(printedRows(report, 'Members')).toHaveText([
    'MemberIncomeIncome PercentageQuotaLeft after quotaPaidSettlement',
    'Ada€1,000.0050.0%€400.00€600.00€1.00€399.00 under quota',
    'Mel Member€1,000.0050.0%€200.00€800.00€0.00€200.00 under quota',
    'Total€2,000.00100.0%€600.00€1,400.00€1.00€599.00 under quota',
  ]);
  await expect(printedRows(report, 'Budget Categories')).toHaveText([
    "CategoryAmountSpentAda's quotaMel Member's quota",
    'Rent€600.00€1.00€400.00€200.00',
    'Total€600.00€1.00€400.00€200.00',
  ]);
  await expect(printedRows(report, 'Amounts Owed')).toHaveText([
    'FromToAmount',
    'Mel MemberAda€0.33',
  ]);
  await expect(printedRows(report, 'Expenses')).toHaveText([
    'ExpenseDateCategoryPaid byAmount',
    `Deposit${shortDate(`${last}-03`)}RentAda€1.00`,
    'Total€1.00',
  ]);
  await expect(printedRows(report, 'Transfers')).toHaveText([
    'CategoryDateFromToAmount',
    `Rent${shortDate(`${last}-04`)}Mel MemberAda€100.00`,
  ]);
  // Only the document is on paper: no navigation, and nothing to press.
  await expect(page.getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('button')).toHaveCount(0);
  await page.emulateMedia({ media: 'screen' });

  await undoArchiveHere(page);
  await expect(region(page, 'Balances so far')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Archive /u })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print Monthly Report' })).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

/** Archives the month whose page is open, from its button and dialog. */
async function archiveHere(page: Page, month: string, whileAsked?: () => Promise<void>) {
  await page.getByRole('button', { name: `Archive ${monthName(`${month}-01`)}` }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('1 expense');
  await whileAsked?.();
  await dialog.getByRole('button', { name: 'Archive', exact: true }).click();
  await expect(dialog).toBeHidden();
}

const archivedMessage = (page: Page, month: string) =>
  page.getByRole('alert').filter({ hasText: `${named(month)} is archived.` });

test('an Archive or an undo shows although the page can’t load it', async ({ page, app }) => {
  const { groupId, last } = await flatWithHistory(page, app);
  await page.goto(`/history/${groupId}/${last}`);
  const archive = page.getByRole('button', { name: `Archive ${monthName(`${last}-01`)}` });
  const report = page.getByRole('button', { name: 'Print Monthly Report' });
  const stale = page.getByText("Couldn't refresh. These figures may be out of date.").first();

  await archiveHere(page, last, () => failLoads(page));

  await expect(stale).toBeVisible();
  await expect(archivedMessage(page, last).getByRole('button', { name: 'Undo' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('Archived');
  await expect(archive).toHaveCount(0);
  // The figures are still those from before, so no Report is offered on them.
  await expect(report).toHaveCount(0);

  // The same after an undo, from a page that had loaded the Archive.
  await page.unroute(serverFunctions);
  await page.getByRole('button', { name: 'Reload data' }).click();
  await expect(report).toBeVisible();
  await failLoads(page);
  await undoArchiveHere(page);

  await expect(stale).toBeVisible();
  await expect(archive).toBeVisible();
  await expect(page.getByRole('main')).toContainText('To archive');
  await expect(page.getByRole('button', { name: 'Undo Archive' })).toHaveCount(0);
  await expect(archivedMessage(page, last)).toHaveCount(0);
  await expect(report).toHaveCount(0);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('article', { name: 'Monthly Plan' })).toBeVisible();
});

test('someone who is no longer the Owner is offered no Undo', async ({ page, app }) => {
  const { groupId, mel, last } = await flatWithHistory(page, app);
  await page.goto(`/history/${groupId}/${last}`);
  await archiveHere(page, last);
  const message = archivedMessage(page, last);
  await expect(message.getByRole('button', { name: 'Undo' })).toBeVisible();

  await makeOwner(app.databaseUrl, groupId, mel);
  await page.getByRole('button', { name: 'Reload data' }).click();

  await expect(page.getByRole('button', { name: 'Undo Archive' })).toHaveCount(0);
  await expect(message.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await expect(message.getByRole('button', { name: 'Dismiss' })).toBeVisible();
});

test('an archived month says so on the other screens, which offer no Add', async ({
  page,
  app,
}) => {
  const { groupId, last } = await flatWithHistory(page, app);
  await page.goto(`/expenses/${groupId}?month=${last}`);
  await expect(addButtons(page)).not.toHaveCount(0);

  await archiveBeside(page, groupId, last);

  for (const screen of ['dashboard', 'expenses', 'transfers']) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one page at a time
    await page.goto(`/${screen}/${groupId}?month=${last}`);
    // oxlint-disable-next-line eslint/no-await-in-loop -- one page at a time
    await expect(
      page.getByText(`${named(last)} is archived, so nothing in it can change.`),
    ).toBeVisible();
    // oxlint-disable-next-line eslint/no-await-in-loop -- one page at a time
    await expect(addButtons(page)).toHaveCount(0);
  }
  await page.getByRole('link', { name: 'See in History' }).click();
  await expect(page).toHaveURL(`/history/${groupId}/${last}?month=${last}`);

  // Nothing is left to archive.
  await page.goto(`/dashboard/${groupId}`);
  // The Group's name comes with its months, which the notice is made from.
  await expect(page.getByRole('heading', { level: 1, name: 'Flat' })).toBeVisible();
  await expect(waiting(page)).toHaveCount(0);
});

test('the current month lists what waits, oldest first, and has no Archive', async ({
  page,
  app,
}) => {
  const { groupId, last, first } = await flatWithHistory(page, app);
  await expensesInDatabase(
    { url: app.databaseUrl, groupId },
    { paidBy: 'Ada', description: 'Keys', date: `${first}-02` },
  );

  for (const screen of ['dashboard', 'expenses', 'transfers']) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one page at a time
    await page.goto(`/${screen}/${groupId}`);
    // oxlint-disable-next-line eslint/no-await-in-loop -- one page at a time
    await expect(waiting(page)).toContainText('2 past months still need archiving.');
    // oxlint-disable-next-line eslint/no-await-in-loop -- one page at a time
    await expect(waiting(page).getByRole('link')).toHaveText([review(first), review(last)]);
  }

  await page.goto(`/history/${groupId}`);
  await page.getByRole('list', { name: 'Months' }).getByRole('link').first().click();
  await expect(page.getByRole('button', { name: 'Reload data' })).toBeVisible();
  await expect(region(page, 'Balances so far')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Archive /u })).toHaveCount(0);
});

test('a Member reads that the Owner can archive, and is offered neither', async ({ page, app }) => {
  const { groupId, mel, last, first } = await flatWithHistory(page, app);
  await archiveBeside(page, groupId, first);
  // Ada, who is looking, is a Member from here on.
  await makeOwner(app.databaseUrl, groupId, mel);

  await page.goto(`/dashboard/${groupId}`);
  await expect(waiting(page)).toContainText(
    '1 past month is still open. The Owner can archive it.',
  );
  await waiting(page)
    .getByRole('link', { name: review(last) })
    .click();
  await expect(region(page, 'Balances so far')).toBeVisible();
  await expect(page.getByRole('button', { name: /Archive/u })).toHaveCount(0);

  await page.goto(`/history/${groupId}/${first}`);
  await expect(region(page, 'Settlements')).toBeVisible();
  await expect(page.getByRole('button', { name: /Archive/u })).toHaveCount(0);
});
