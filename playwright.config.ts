import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const chrome =
  process.platform === 'win32' && existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
// GitHub's runners draw WebGL on the processor, so every render takes far longer than on a graphics card.
const software = !!process.env.CI
// They run these tests, which cover each main flow. Everywhere else the whole suite runs.
const essential = [
  'studio reveals the watch',
  'share an open sawtooth star',
  'the crown winds by drag',
  'persist on refresh, and reset',
  'an animated assembly seats every part',
  'editing a linked watch',
  'a small phone can fit a petite watch',
  'tapping a lighting choice',
  'swiping the choices on a phone',
  'start over can be cancelled',
  'WebGL recovery',
  'assembly sounds',
]
const baseURL = 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  workers: 1,
  fullyParallel: true,
  forbidOnly: software,
  ...(software && { grep: new RegExp(essential.join('|')) }),
  timeout: software ? 360000 : 60000,
  expect: { timeout: software ? 90000 : 10000 },
  use: {
    baseURL,
    channel: chrome ? 'chrome' : 'chromium',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    viewport: { width: 1280, height: 800 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --strictPort',
    url: baseURL,
  },
})
