// oxlint-disable-next-line import/no-unassigned-import -- importing it adds the DOM matchers to `expect`
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Vitest has no global hooks here, so Testing Library can't unmount by itself.
afterEach(cleanup);
