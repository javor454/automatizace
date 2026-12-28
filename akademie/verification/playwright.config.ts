import { defineConfig, devices } from '@playwright/test';

// Runs against an isolated Akademie (port 4100) with its own Barkleys (3200/3201) and progress dir.
const env = {
  AKADEMIE_PORT: '4100', APP_PORT: '3200', SIGN_PORT: '3201',
  PROGRESS_DIR: '.data/akv/progress', TESTS_DIR: '.data/akv/tests',
  BARKLEYS_DB: '.data/akv/main.db', BARKLEYS_VERIFY_DB: '.data/akv/verify.db',
  NO_OPEN: '1', AKADEMIE_FAKE_SYSTEM: 'akademie/verification/fake-system.json',
};

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.check\.ts/,
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 8_000 },
  globalSetup: './global-setup.ts',
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4100', locale: 'cs-CZ', viewport: { width: 1360, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] },
  projects: [
    { name: 'meta', testMatch: /meta\.check\.ts/ },
    { name: 'ui', testMatch: /ui\.check\.ts/, use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 900 } } },
    { name: 'golden', testMatch: /golden\.check\.ts/, use: { ...devices['Desktop Chrome'] } },
    { name: 'sniff', testMatch: /sniff\.check\.ts/, use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'node --disable-warning=ExperimentalWarning --import tsx akademie/server/main.ts',
    cwd: '../..',
    url: 'http://localhost:4100/api/state',
    reuseExistingServer: !!process.env.AK_REUSE,
    timeout: 120_000,
    env,
    stdout: 'pipe',
  },
});
