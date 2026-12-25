import { configDefaults, defineConfig } from 'vitest/config';
import { vitestFailures } from './test/vitest-failures.ts';

export default defineConfig({
  test: {
    reporters: [...configDefaults.reporters, vitestFailures],
    projects: [
      {
        test: {
          name: 'pure',
          include: ['src/**/*.test.ts', 'src/**/*.test.tsx', '{scripts,test}/**/*.test.ts'],
          exclude: ['**/*.db.test.ts'],
          // Component tests choose jsdom in their first line.
          setupFiles: ['test/components-setup.ts'],
        },
      },
      {
        test: {
          name: 'database',
          include: ['src/**/*.db.test.ts', 'scripts/**/*.db.test.ts'],
          globalSetup: ['test/database-run.ts'],
          setupFiles: ['test/database-setup.ts'],
          // Some take seconds even alone: Better Auth holds an email back for
          // half a second, and other agents may be using this machine.
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
});
