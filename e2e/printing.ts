// What browser tests see of printing. No test can look at the browser's print
// window, so it is replaced by one that notes which document it got.
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/** Presses the button, and waits for the print window to open on its document. */
export async function print(page: Page, document: 'Monthly Plan' | 'Monthly Report') {
  await page.evaluate(() => {
    delete globalThis.document.documentElement.dataset.printed;
    globalThis.print = () => {
      const onPaper = globalThis.document.querySelector('article');
      globalThis.document.documentElement.dataset.printed =
        onPaper?.getAttribute('aria-label') ?? '';
    };
  });
  await page.getByRole('button', { name: `Print ${document}` }).click();
  await expect(page.locator('html')).toHaveAttribute('data-printed', document);
}

/** The rows of one of the printed document's tables, by its heading. */
export function printedRows(article: Locator, table: string): Locator {
  return article.getByRole('region', { name: table }).getByRole('row');
}
