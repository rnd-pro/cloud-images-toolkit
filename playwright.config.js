import { defineConfig } from '@playwright/test';

const HTTP_PORT = 19381;
const WS_PORT = 19380;

export default defineConfig({
  testDir: './test/e2e',
  timeout: 30000,
  retries: 0,
  use: {
    baseURL: `http://localhost:${HTTP_PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium' },
    },
  ],
  webServer: {
    command: `node ./test/e2e/server.js ${WS_PORT} ${HTTP_PORT}`,
    port: HTTP_PORT,
    reuseExistingServer: false,
    timeout: 15000,
  },
});
