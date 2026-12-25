// What browser tests see of printing. No test can look at the browser's print
// window, so it is replaced by one that notes what it got each time it opens.
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

type DocumentName = 'Monthly Plan' | 'Monthly Report';

export async function watchPrintWindow(page: Page): Promise<void> {
  await page.evaluate(() => {
    const { dataset } = globalThis.document.documentElement;
    delete dataset.printed;
    delete dataset.printedText;
    const opened: string[] = [];
    globalThis.print = () => {
      const onPaper = globalThis.document.querySelector('article');
      opened.push(onPaper?.getAttribute('aria-label') ?? '');
      dataset.printed = opened.join(', ');
      dataset.printedText = onPaper?.textContent ?? '';
    };
  });
}

/**
 * Waits for the print window to have opened on `documents`, one for each time,
 * since `watchPrintWindow`. Returns the text on paper at the last one.
 */
export async function expectPrinted(page: Page, ...documents: DocumentName[]): Promise<string> {
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-printed', documents.join(', '));
  return (await html.getAttribute('data-printed-text')) ?? '';
}

/** Presses the button, and waits for the print window to open once, on its document. */
export async function print(page: Page, document: DocumentName): Promise<string> {
  await watchPrintWindow(page);
  await page.getByRole('button', { name: `Print ${document}` }).click();
  return expectPrinted(page, document);
}

/** The rows of one of the printed document's tables, by its heading. */
export function printedRows(article: Locator, table: string): Locator {
  return article.getByRole('region', { name: table }).getByRole('row');
}
