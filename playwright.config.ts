import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4182'

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.pw.ts',
  workers: 1,
  expect: { timeout: 15000 },
  use: {
    baseURL,
    viewport: { width: 1280, height: 800 },
    channel: process.env.BROWSER_CHANNEL,
    reducedMotion: 'reduce',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4182 --strictPort --bypass-lock',
    url: baseURL,
  },
})
