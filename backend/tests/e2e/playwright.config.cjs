'use strict';

const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: '**/*.spec.cjs',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: 'list',
  use: {
    browserName: process.env.MINDCRM_E2E_BROWSER || 'chromium',
    headless: true,
    trace: 'retain-on-failure',
    acceptDownloads: true,
  },
});
