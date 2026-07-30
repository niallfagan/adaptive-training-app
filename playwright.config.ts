import {defineConfig, devices} from '@playwright/test';

const localWebServerCommand = process.platform === 'win32'
  ? 'set "VITE_LOCAL_FIREBASE_MODE=true" && set "VITE_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099" && set "VITE_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080" && set "VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST=127.0.0.1:5001" && npm run dev'
  : 'VITE_LOCAL_FIREBASE_MODE=true VITE_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 VITE_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST=127.0.0.1:5001 npm run dev';

export default defineConfig({
  testDir: './tests/browser',
  outputDir: 'test-results',
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  reporter: [['list'], ['html', {outputFolder: 'playwright-report', open: 'never'}]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:3000',
    timezoneId: 'America/Chicago',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    serviceWorkers: 'block',
  },
  webServer: {
    command: localWebServerCommand,
    url: 'http://127.0.0.1:3000/login',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
