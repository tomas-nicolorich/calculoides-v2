import type { Reporter } from 'vitest/node';
import { keepFailure } from './keep-failures.ts';

interface Failure {
  message: string;
  stack?: string | undefined;
}

function textsOf(errors: readonly Failure[]): string[] {
  return errors.map(({ message, stack = '' }) =>
    stack.includes(message) ? stack : `${message}\n${stack}`,
  );
}

/** Writes what failed in a Vitest run to `.check/failures.log`. */
export const vitestFailures: Reporter = {
  onTestCaseResult(test) {
    const { state, errors } = test.result();
    if (state === 'failed') {
      keepFailure(`${test.module.relativeModuleId} > ${test.fullName}`, textsOf(errors));
    }
  },
  // A file that can't load, and an error outside any test, fail no test case.
  onTestRunEnd(modules, unhandled) {
    for (const module of modules) {
      const errors = module.errors();
      if (errors.length > 0) {
        keepFailure(module.relativeModuleId, textsOf(errors));
      }
    }
    if (unhandled.length > 0) {
      keepFailure('outside any test', textsOf(unhandled));
    }
  },
};
