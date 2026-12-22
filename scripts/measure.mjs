import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { cpus, release, platform } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const output = process.argv[2]
const windowsChrome =
  process.platform === 'win32' && existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
const profiles = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
}

async function command(page, id) {
  await page.locator('#menu').click()
  await page.locator('#' + id).click()
}
async function reset(page) {
  await command(page, 'reset')
  await page.locator('#restart').click()
}
async function capture(page, device) {
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  async function save(label, wait = 100) {
    await page.mouse.move(0, 0)
    await page.evaluate(() => {
      window.scrollTo(0, 0)
      document.querySelector('#choices').scrollTop = 0
    })
    await page.waitForTimeout(wait)
    await page.screenshot({ path: join(output, device + '-' + label + '.png') })
  }
  const choose = async (key) => {
    const option = page.locator('[data-key="' + key + '"]')
    const part = await option.evaluate((button) => button.closest('[data-part]').dataset.part)
    if (!(await option.isVisible())) await page.locator('[data-category=' + part + ']').click()
    await option.click()
  }
  const step = async () => {
    await page.locator('#next').click()
  }
  await reset(page)
  await save('builder', 860)
  const view = page.locator('#watch')
  async function profile(label) {
    for (let i = 0; i < 12; i++) await view.press('ArrowLeft')
    await save(label, 240)
  }
  async function detail(label, x, y) {
    const bounds = await view.boundingBox()
    if (!bounds) throw new Error('Missing watch viewport')
    await view.dblclick({ position: { x: x * bounds.width, y: y * bounds.height } })
    await view.press('=')
    await view.press('=')
    await save(label, 870)
    await view.dblclick({ position: { x: bounds.width / 2, y: bounds.height / 2 } })
    await page.waitForTimeout(870)
  }
  await detail('balance-detail', device === 'desktop' ? 0.69 : 0.67, 0.49)
  await detail('wind-detail', 0.36, 0.32)
  await page.locator('#explode').press('End')
  await page.locator('#explode').blur()
  await save('exploded')
  await choose('automatic')
  await choose('ruthenium')
  await choose('pearl')
  await choose('roseRotor')
  await choose('brightHead')
  await save('automatic-exploded')
  await page.locator('#explode').press('Home')
  await page.locator('#explode').blur()
  await save('automatic', 800)
  async function edit(part, ...keys) {
    await page.locator('#stage').click()
    await page.locator('[data-step=' + part + ']').click()
    for (const key of keys) await choose(key)
  }
  await step()
  await choose('drift')
  await choose('wedges')
  await save('choose-dial', 1650)
  await step()
  await choose('alpha')
  await choose('iceTip')
  await save('hands', 2300)
  await step()
  await choose('lyre')
  await choose('coin')
  await choose('box')
  await save('case', 2450)
  await step()
  await choose('rice')
  await save('strap', 1980)
  await step()
  await save('snow', 4750)
  await view.dblclick()
  await save('snow-detail', 860)
  await edit('metal', 'round', 'smooth', 'dome')
  await edit('dial', 'abyss', 'summit')
  await edit('hands', 'pencil', 'spark', 'orangeTip')
  await edit('strap', 'trio')
  await step()
  await save('summit', 860)
  await edit('dial', 'azure', 'sticks')
  await edit('hands', 'dauphine', 'needle', 'plainTip')
  await edit('strap', 'leather', 'croc', 'ocean')
  await step()
  await save('pleats', 860)
  await detail('strap-detail', 0.63, device === 'desktop' ? 0.151 : 0.123)
  for (let i = 0; i < 6; i++) await view.press('ArrowLeft')
  await view.press('ArrowUp')
  await save('angle', 240)
  await command(page, 'center')
  await page.waitForTimeout(860)
  await profile('automatic-side')
  await command(page, 'center')
  await page.waitForTimeout(860)
  await page.locator('#explode').press('End')
  await save('finished-exploded')
  await page.locator('#explode').press('Home')
  await edit('metal', 'cushion', 'titanium', 'satin', 'low')
  await edit('dial', 'army', 'field', 'railway')
  await edit('hands', 'arrow', 'pip', 'redTip')
  await edit('strap', 'textile', 'stone', 'cream')
  await step()
  await save('field', 860)
  await edit('metal', 'steel', 'shield', 'scallop')
  await edit('dial', 'ripple', 'dots', 'fine')
  await edit('hands', 'sword', 'plainTip')
  await edit('strap', 'slope')
  await step()
  await save('bracelet', 860)
  await edit('metal', 'lyre', 'ceramic', 'box')
  await edit('strap', 'rubber', 'black')
  await step()
  await save('rubber', 860)
  await edit('metal', 'prism', 'dome', 'round')
  await edit('dial', 'sand', 'marine', 'railway')
  await edit('hands', 'leaf', 'blued', 'needle')
  await edit('strap', 'leather', 'calf', 'espresso', 'tone')
  await step()
  await save('linen', 860)
  await reset(page)
  for (let i = 0; i < 5; i++) await step()
  await command(page, 'center')
  await save('dial', 940)
  await profile('manual-side')
  await command(page, 'center')
  await page.waitForTimeout(850)
  await command(page, 'flip')
  await save('movement', 940)
  await view.dblclick()
  await save('macro', 940)
}

async function measureOrbit(page) {
  const start = await page.locator('#watch').evaluate((c) => {
    const bounds = c.getBoundingClientRect()
    return { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 }
  })
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  const stats = await page.evaluate(async (start) => {
    const canvas = document.querySelector('#watch')
    const size = Math.min(canvas.clientWidth, canvas.clientHeight)
    const frames = []
    let backFrames = 0
    let before = await new Promise(requestAnimationFrame)
    for (let i = 1; i <= 360; i++) {
      const angle = (2 * Math.PI * i) / 180
      canvas.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          pointerId: 1,
          pointerType: 'mouse',
          buttons: 1,
          clientX: start.x + size * 0.77 * Math.sin(angle),
          clientY: start.y + size * 0.082 * Math.sin(angle * 2),
        }),
      )
      if (canvas.dataset.side === 'back') backFrames++
      const stamp = await new Promise(requestAnimationFrame)
      frames.push(stamp - before)
      before = stamp
    }
    if (backFrames < 60 || backFrames > 300) throw new Error('Orbit did not cross both faces')
    const mean = frames.reduce((a, b) => a + b) / frames.length
    frames.sort((a, b) => a - b)
    const percentile = (p) => Number(frames[Math.ceil(frames.length * p) - 1].toFixed(2))
    return {
      frames: frames.length,
      backFrames,
      fps: +(1000 / mean).toFixed(1),
      meanMs: +mean.toFixed(2),
      p50Ms: percentile(0.5),
      p95Ms: percentile(0.95),
      p99Ms: percentile(0.99),
      maxMs: percentile(1),
      over17ms: frames.filter((delta) => delta > 17).length,
    }
  }, start)
  await page.mouse.up()
  return stats
}

async function measureInstallations(page) {
  return page.evaluate(async () => {
    const canvas = document.querySelector('#watch')
    const next = document.querySelector('#next')
    const results = {}
    const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(performance.now())))
    for (const step of ['dial', 'hands', 'metal', 'strap']) {
      const start = await frame()
      next.click()
      if (canvas.dataset.installing !== step) throw new Error('Missing installation for ' + step)
      const intervals = []
      let last = start
      do {
        const now = await frame()
        intervals.push(now - last)
        last = now
        if (now - start > 15000) throw new Error('Installation timed out for ' + step)
      } while (canvas.hasAttribute('data-installing'))
      results[step] = {
        firstFrameMs: +intervals[0].toFixed(1),
        durationMs: Math.round(last - start),
        maxMs: +Math.max(...intervals).toFixed(1),
        over50ms: intervals.filter((gap) => gap > 50).length,
      }
    }
    return results
  })
}

async function benchmark(browser, url, profile, device) {
  const firstFrames = []
  let installations
  for (let i = 0; i < 3; i++) {
    const page = await browser.newPage(profile)
    try {
      let issue
      page.on('pageerror', (error) => {
        issue ??= error
      })
      page.on('console', (msg) => {
        if (msg.type() === 'error' || msg.text().includes('WebGL: INVALID')) issue ??= new Error(msg.text())
      })
      await page.goto(url)
      await page.waitForFunction(() => performance.getEntriesByName('watch-ready').length)
      firstFrames.push(
        await page.evaluate(() => Math.round(performance.getEntriesByName('watch-ready')[0].startTime)),
      )
      if (i === 0 && !process.argv.includes('--screens-only'))
        installations = await measureInstallations(page)
      if (issue) throw issue
      if (i !== 2) continue
      const info = await page.evaluate(() => {
        const canvas = document.querySelector('#watch')
        const gl = canvas.getContext('webgl2')
        const debug = gl.getExtension('WEBGL_debug_renderer_info')
        const resources = [
          ...performance.getEntriesByType('navigation'),
          ...performance.getEntriesByType('resource'),
        ]
        const bytes = (field) => resources.reduce((total, r) => total + r[field], 0)
        return {
          renderer: debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
          canvas: [canvas.width, canvas.height],
          resources: resources.length,
          encodedBytes: bytes('encodedBodySize'),
          decodedBytes: bytes('decodedBodySize'),
          transferredBytes: bytes('transferSize'),
        }
      })
      if (output && process.argv.includes('--screens-only')) {
        await capture(page, device)
        if (issue) throw issue
        continue
      }
      const benchOrbit = await measureOrbit(page)
      await reset(page)
      await page.locator('#explode').press('End')
      const explodedOrbit = await measureOrbit(page)
      await page.locator('[data-key=automatic]').click()
      await page.locator('#explode').press('Home')
      const automaticOrbit = await measureOrbit(page)
      await reset(page)
      for (let i = 0; i < 5; i++) await page.locator('#next').click()
      await page.waitForTimeout(1000)
      const orbit = await measureOrbit(page)
      await page.locator('#stage').click()
      await page.locator('[data-step=strap]').click()
      await page.locator('[data-key=five]').click()
      await page.waitForTimeout(910)
      const braceletOrbit = await measureOrbit(page)
      console.log(
        JSON.stringify(
          {
            device,
            ...profile,
            ...info,
            firstFrames,
            installations,
            benchOrbit,
            explodedOrbit,
            automaticOrbit,
            orbit,
            braceletOrbit,
          },
          null,
          2,
        ),
      )
      if (output) {
        await command(page, 'center')
        await page.waitForTimeout(1000)
        await capture(page, device)
      }
      if (issue) throw issue
    } finally {
      await page.close()
    }
  }
}

const server = await preview({ preview: { host: '127.0.0.1', port: 4196 } })
try {
  const browser = await chromium.launch({
    channel: windowsChrome ? 'chrome' : 'chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    if (output) await mkdir(output, { recursive: true })
    console.log(platform(), release(), cpus()[0].model, 'Chromium', browser.version())
    for (const [device, profile] of Object.entries(profiles)) {
      await benchmark(browser, server.resolvedUrls.local[0], profile, device)
    }
  } finally {
    await browser.close()
  }
} finally {
  await server.close()
}
