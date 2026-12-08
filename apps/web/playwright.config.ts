import { defineConfig, devices } from '@playwright/test';

/**
 * E2E tests run against the production build (vite preview) so the service
 * worker and offline behaviour are realistic.
 * WebKit is used when installed (RECIP_E2E_WEBKIT=1); otherwise the iPhone
 * profile is emulated with Chromium (viewport, touch, user agent).
 */
const iphone = devices['iPhone 14'];
const useWebkit = process.env.RECIP_E2E_WEBKIT === '1';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173/',
    trace: 'off',
    locale: 'de-DE',
  },
  projects: [
    { name: 'pixel', use: { ...devices['Pixel 7'] } },
    {
      name: 'iphone',
      use: useWebkit
        ? { ...iphone }
        : { ...iphone, browserName: 'chromium', defaultBrowserType: 'chromium' },
    },
  ],
  webServer: {
    command: 'pnpm build && pnpm preview --port 4173 --strictPort',
    // demo seed (?seed=many) is needed by the performance test
    env: { VITE_RECIP_DEMO: '1' },
    url: 'http://localhost:4173/',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
