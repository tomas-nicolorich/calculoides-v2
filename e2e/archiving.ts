// Archiving a month as the Owner does, so that browser tests hold real saved
// results.
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** The month, like `2026-03`, on its page in a tab of its own. `page` stays as it is. */
export async function archiveBeside(page: Page, groupId: string, month: string): Promise<void> {
  const beside = await page.context().newPage();
  await beside.goto(`/history/${groupId}/${month}`);
  await beside.getByRole('button', { name: /^Archive \w+$/u }).click();
  const dialog = beside.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Archive', exact: true }).click();
  await expect(dialog).toBeHidden();
  await beside.close();
}

/** Undoes the Archive of the month whose page is open. */
export async function undoArchiveHere(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Undo Archive' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Undo Archive' }).click();
  await expect(dialog).toBeHidden();
}
