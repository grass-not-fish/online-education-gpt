import { defineConfig, devices } from '@playwright/test'
import { existsSync } from 'node:fs'

const systemChromium = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync)

const testOrigin = 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  reporter: 'html',
  use: {
    baseURL: testOrigin,
    launchOptions: systemChromium ? { executablePath: systemChromium } : undefined,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: process.env.E2E_DATABASE_URL ? {
    command: 'npm run dev -- --host 127.0.0.1 --port 4173',
    url: testOrigin,
    reuseExistingServer: !process.env.CI,
  } : undefined,
})
