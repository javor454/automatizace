import { defineConfig, devices } from '@playwright/test';

// Konfigurace pro testy studentky ve složce tests/.
export default defineConfig({
  testDir: './tests',
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3000',
    locale: 'cs-CZ',
    timezoneId: 'Europe/Prague',
    trace: process.env.AKADEMIE ? 'retain-on-failure' : 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run app',
    url: 'http://localhost:3000/api/health',
    reuseExistingServer: true,
    timeout: 90_000,
  },
});
