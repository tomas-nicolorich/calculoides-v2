// Archiving a month as the Owner does, so that browser tests hold real saved
// results.
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** The month, like `2026-03`, on its page in a tab of its own. `page` stays as it is. */
async function beside(
  page: Page,
  { groupId, month }: { groupId: string; month: string },
  act: (tab: Page) => Promise<void>,
): Promise<void> {
  const tab = await page.context().newPage();
  await tab.goto(`/history/${groupId}/${month}`);
  await act(tab);
  await tab.close();
}

/** Archives a month without touching what `page` shows. */
export async function archiveBeside(page: Page, groupId: string, month: string): Promise<void> {
  await beside(page, { groupId, month }, async (tab) => {
    await tab.getByRole('button', { name: /^Archive \w+$/u }).click();
    const dialog = tab.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(dialog).toBeHidden();
  });
}

/** Undoes a month's Archive without touching what `page` shows. */
export async function undoArchiveBeside(page: Page, groupId: string, month: string): Promise<void> {
  await beside(page, { groupId, month }, undoArchiveHere);
}

/** Undoes the Archive of the month whose page is open. */
export async function undoArchiveHere(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Undo Archive' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Undo Archive' }).click();
  await expect(dialog).toBeHidden();
}
