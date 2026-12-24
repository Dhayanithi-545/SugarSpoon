import { defineConfig } from '@playwright/test';

// Browser tests run against the production build (with its CSP), served by `vite preview`.
// On machines where Playwright's own Chromium can't be downloaded, set PW_CHANNEL=msedge or chrome.
const PORT = 4173;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}/SugarSpoon/`,
    channel: process.env.PW_CHANNEL || undefined,
    serviceWorkers: 'block',
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/SugarSpoon/`,
    reuseExistingServer: !process.env.CI,
    // TEST settings so the label-photo button shows; the endpoint is mocked in the tests.
    env: {
      VITE_SUPABASE_URL: 'https://npphpdhfkizrosvpwobm.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
    },
    timeout: 180_000,
  },
});
