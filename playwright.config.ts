import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4182'
const ci = Boolean(process.env.CI)

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.pw.ts',
  workers: 1,
  reporter: 'list',
  timeout: ci ? 60000 : 30000,
  expect: { timeout: ci ? 25000 : 15000 },
  use: {
    baseURL,
    viewport: { width: 1280, height: 800 },
    // CI 用软件渲染。保留实际布局与点选坐标，降低桌面画布的填充开销。
    deviceScaleFactor: ci ? .65 : 1,
    channel: process.env.BROWSER_CHANNEL,
    reducedMotion: 'reduce',
    launchOptions: { args: ci ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-unsafe-swiftshader'] },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4182 --strictPort --bypass-lock',
    url: baseURL,
  },
})
