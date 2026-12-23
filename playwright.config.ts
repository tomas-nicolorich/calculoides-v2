import { defineConfig, devices } from '@playwright/test';

// Each worker starts its own app (see e2e/app.ts), so there is no shared `webServer`.
export default defineConfig({
  testDir: 'e2e',
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
