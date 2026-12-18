import { defineConfig } from '@playwright/test';

const ORIGIN = 'http://localhost:4174';

/** Les proves s'executen sobre la versió compilada, amb el Chrome instal·lat a l'ordinador. */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 3,
  // Amb diversos navegadors alhora, un ordinador modest pot trigar a pintar.
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    baseURL: ORIGIN,
    // La benvinguda ja s'ha vist: té la seva pròpia prova.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: ORIGIN,
          localStorage: [
            {
              name: 'pupil-preferencies',
              value: JSON.stringify({ state: { welcomed: true }, version: 1 }),
            },
          ],
        },
      ],
    },
    channel: 'chrome',
    locale: 'ca-ES',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --port 4174 --strictPort',
    url: ORIGIN,
    reuseExistingServer: false,
  },
});
