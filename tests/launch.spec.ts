import { expect, test } from '@playwright/test'

test('the published page offers a large Caliber preview without JavaScript', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false })
  try {
    await page.goto('/')
    await expect(page.locator('noscript p')).toBeVisible()
    await expect(page.locator('noscript p')).toContainText('Enable JavaScript')
    await expect(page.locator('#loading img')).toBeHidden()
    const url = 'https://caliber.jdimarco.com/'
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', url)
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', url)
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image')
    for (const selector of ['property="og:image"', 'name="twitter:image"'])
      await expect(page.locator('meta[' + selector + ']')).toHaveAttribute('content', url + 'og-card.png')
    await expect(page.locator('meta[property="og:image:type"]')).toHaveAttribute('content', 'image/png')
    const image = await page.request.get('/og-card.png')
    expect(image.headers()['content-type']).toContain('image/png')
    const bytes = await image.body()
    const width = bytes.readUInt32BE(16)
    const height = bytes.readUInt32BE(20)
    expect([width, height]).toEqual([1280, 640])
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', String(width))
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', String(height))
    const notices = await (await page.request.get('/licenses.txt')).text()
    for (const notice of [
      'Jack DiMarco',
      'three',
      '@fontsource-variable/inter',
      '@fontsource/cormorant-garamond',
      'balogrichard',
    ])
      expect(notices).toContain(notice)
  } finally {
    await page.close()
  }
})

for (const asset of ['**/three-core-*.js', '**/*.webp', '**/assets/*.css']) {
  test('reload recovers the requested watch after failing to load ' + asset, async ({ page }) => {
    await page.route(asset, (route) => route.fulfill({ status: 404, body: '' }))
    await page.goto('/#watch=1&caliber=classicForm')
    await expect(page.getByRole('alert')).toContainText('The studio couldn’t')
    await expect(page.locator('#loading img')).toBeHidden()
    await expect(page.locator('main')).toHaveAttribute('inert', '')
    await page.unroute(asset)
    await page.getByRole('button', { name: 'Reload studio' }).click()
    await expect(page.locator('#loading')).toBeHidden()
    await expect(page.locator('body')).toHaveAttribute('data-stage', 'complete')
    await page.locator('#stage').click()
    await page.locator('[data-step=caliber]').click()
    await expect(page.locator('[data-key=classicForm]')).toHaveAttribute('aria-pressed', 'true')
  })
}

test('an unavailable WebGL context explains the graphics requirement', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null })
  })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('WebGL 2')
  await expect(page.getByRole('button', { name: 'Reload studio' })).toBeVisible()
  await expect(page.locator('main')).toHaveAttribute('inert', '')
})
