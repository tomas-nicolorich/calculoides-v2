import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { keepFailure } from '../test/keep-failures.ts';

/** Writes what failed in a browser test run to `.check/failures.log`. */
// oxlint-disable-next-line import/no-default-export -- Playwright loads a reporter from its default export
export default class BrowserFailures implements Reporter {
  onTestEnd(test: TestCase, result: TestResult): void {
    if (result.status !== test.expectedStatus && result.status !== 'skipped') {
      const errors = result.errors.map((error) => error.stack ?? error.message ?? '');
      keepFailure(test.titlePath().filter(Boolean).join(' > '), [result.status, ...errors]);
    }
  }
}
