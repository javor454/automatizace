import { defineConfig, devices } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// macOS 27 hides ~/Library/Application Support/Firefox behind Full Disk Access; Playwright's
// Firefox then fails with "Could not find profile folder". A blank home avoids the lookup.
const firefoxEnv = process.platform === 'darwin'
  ? { CFFIXED_USER_HOME: mkdtempSync(join(tmpdir(), 'pw-firefox-home-')) }
  : undefined;

// Dedicated ports and DB so verification never touches the instance Jirka or Akademie runs.
const env = {
  APP_PORT: '3100',
  SIGN_PORT: '3101',
  DB_PATH: '.data/verify-app.db',
  BUG_STATE_FILE: '.data/verify-bugs.json',
};

export default defineConfig({
  testDir: '.',
  workers: 1, // shared DB and global flags
  timeout: 30_000,
  expect: { timeout: Number(process.env.VERIFY_EXPECT_TIMEOUT ?? 6_000) },
  reporter: process.env.VERIFY_REPORTER ? [[process.env.VERIFY_REPORTER]] : [['list']],
  use: {
    baseURL: 'http://localhost:3100',
    locale: 'cs-CZ',
    timezoneId: 'Europe/Prague',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'meta', testMatch: /meta\/.*\.spec\.ts/ },
    { name: 'chromium', testMatch: /ac\/.*\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', testMatch: /ac\/.*\.spec\.ts/, use: { ...devices['Desktop Firefox'], launchOptions: { env: { ...process.env, ...firefoxEnv } } } },
    { name: 'webkit', testMatch: /ac\/.*\.spec\.ts/, use: { ...devices['Desktop Safari'] } },
    { name: 'bugs', testMatch: /bugs\/.*\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run start',
    cwd: '..',
    url: 'http://localhost:3100/api/health',
    reuseExistingServer: !!process.env.VERIFY_REUSE,
    timeout: 90_000,
    env,
  },
});
