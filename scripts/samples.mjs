import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 0, open: false } })
const chrome =
  process.platform === 'win32' && existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
try {
  await server.listen()
  const browser = await chromium.launch({
    channel: chrome ? 'chrome' : 'chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage()
    const errors = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.route(server.resolvedUrls.local[0], (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
    )
    await page.goto(server.resolvedUrls.local[0])
    const { image, positions } = await page.evaluate(async () => {
      const { renderSamples } = await import('/scripts/render-samples.ts')
      return renderSamples()
    })
    if (errors.length) throw new Error(errors.join('\n'))
    await writeFile('src/samples.webp', Buffer.from(image.split(',')[1], 'base64'))
    await writeFile('src/samples.json', JSON.stringify(positions, null, 2) + '\n')
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
