import { defineConfig, devices } from '@playwright/test';

// Konfigurace pro testy studentky ve složce tests/.
// Proměnné prostředí nastavuje jen Akademie při svém ověřování; běžně platí výchozí hodnoty.
const baseURL = process.env.BASE_URL ?? 'http://localhost:3000';

export default defineConfig({
  testDir: process.env.TESTS_DIR ?? './tests',
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    locale: 'cs-CZ',
    timezoneId: 'Europe/Prague',
    trace: process.env.AKADEMIE ? 'retain-on-failure' : 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run app',
    url: `${baseURL}/api/health`,
    reuseExistingServer: true,
    timeout: 90_000,
  },
});
