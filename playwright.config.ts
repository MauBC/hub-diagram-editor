import { defineConfig } from '@playwright/test';

const host = 'http://127.0.0.1:4210';

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: 'test-results',
  reporter: 'list',
  workers: 2,
  timeout: 45_000,
  use: { baseURL: host, browserName: 'chromium', viewport: { width: 1440, height: 900 } },
  projects: [
    { name: 'public', testMatch: ['**/editor.spec.ts', '**/automation.spec.ts'] },
    {
      name: 'private', testMatch: ['**/private.spec.ts', '**/automation-private.spec.ts'],
      outputDir: 'test-data/private/playwright'
    }
  ],
  webServer: {
    command: 'npm exec ng -- serve --host 127.0.0.1 --port 4210',
    url: host,
    timeout: 120_000
  }
});
