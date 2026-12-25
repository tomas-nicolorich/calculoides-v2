import { defineConfig, devices } from '@playwright/test';

// Each worker starts its own app (see e2e/app.ts), so there is no shared `webServer`.
export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup.ts',
  reporter: [['list'], ['./e2e/browser-failures.ts']],
  use: { trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
