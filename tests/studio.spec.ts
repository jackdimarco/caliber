import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { fitGroup } from '../src/sizing.ts'
import { original, storageKey, type Design } from '../src/design.ts'
import { wordmarkArt } from '../src/wordmark.ts'
import { beatsPerSecond } from '../src/mechanics.ts'

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([])
  const errors = (await page.consoleMessages())
    .filter((entry) => entry.type() === 'error' || /WebGLProgram|GL_INVALID/.test(entry.text()))
    .map((entry) => entry.text())
  expect(errors).toEqual([])
})

async function ready(page: Page) {
  await expect(page.locator('#watch')).toHaveAttribute('aria-busy', 'false')
  await expect(page.locator('#error')).toBeHidden()
}

for (const mobile of [false, true]) {
  test(`the ${mobile ? 'phone' : 'desktop'} studio reveals the watch and controls together`, async ({
    page,
  }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 })
    if (mobile)
      await page.addInitScript(() => {
        HTMLImageElement.prototype.decode = () => Promise.reject(new DOMException('Decode interrupted'))
      })
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.toDataURL = () => {
        performance.mark('canvas-encoded')
        return 'data:,'
      }
    })
    let release!: () => void
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route('**/*.webp', async (route) => {
      await pending
      await route.continue()
    })
    await page.goto(mobile ? '/#watch=1&caliber=petiteMoon&size=small' : '/', {
      waitUntil: 'domcontentloaded',
    })
    const viewer = page.locator('#watch')
    const loading = page.locator('#loading')
    try {
      await expect(page.locator('#dial-options button').first()).toBeAttached()
      await expect(loading).toBeVisible()
      await expect(viewer).toHaveAttribute('aria-busy', 'true')
      await expect(page.locator('header')).toHaveAttribute('inert', '')
      await expect(page.locator('main')).toHaveAttribute('inert', '')
      await expect(loading).toHaveCSS('background-color', 'rgb(16, 16, 15)')
      expect(
        await page.evaluate(() =>
          ['.brand', '#designer', '#watch', '#explode'].every((selector) => {
            const area = document.querySelector(selector)?.getBoundingClientRect()
            return (
              area &&
              !!document
                .elementFromPoint(area.left + area.width / 2, area.top + area.height / 2)
                ?.closest('#loading')
            )
          }),
        ),
      ).toBe(true)
      expect(await page.evaluate(() => performance.getEntriesByName('watch-ready'))).toHaveLength(0)
    } finally {
      release()
    }
    await ready(page)
    await expect(loading).toBeHidden()
    await expect(page.locator('header')).not.toHaveAttribute('inert')
    await expect(page.locator('main')).not.toHaveAttribute('inert')
    await expect(viewer).toBeVisible()
    await expect(page.locator('header')).toBeVisible()
    await expect(page.locator('#designer')).toBeVisible()
    await expect(page.locator('#explode')).toBeVisible()
    await expect(page.locator('#gesture')).toBeVisible({ visible: !mobile })
    expect(await page.evaluate(() => performance.getEntriesByName('watch-ready'))).toHaveLength(1)
    expect(await page.evaluate(() => performance.getEntriesByName('canvas-encoded'))).toHaveLength(0)
  })
}

test('the header and tab icon share an open sawtooth star', async ({ page }) => {
  await page.goto('/')
  await ready(page)
  const icon = page.locator('#loading img')
  await expect(page).toHaveTitle('Caliber')
  const brand = page.getByRole('img', { name: 'Caliber', exact: true })
  await expect(brand).toBeVisible()
  await expect(brand.locator('svg')).toHaveCSS('overflow', 'visible')
  await expect(brand.locator('path')).toHaveAttribute('d', wordmarkArt.path)
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href', '/icon.svg')
  const ivory = [247, 243, 232, 255]
  const ink = [29, 27, 25, 255]
  for (const [rel, size, backdrop] of [
    ['icon', 16, '#f9f9f9'],
    ['icon', 16, '#303134'],
    ['icon', 32, '#f9f9f9'],
    ['icon', 32, '#303134'],
    ['apple-touch-icon', 180, null],
  ] as const) {
    const pixels = await page.locator('link[rel=' + rel + ']').evaluate(
      async (link: HTMLLinkElement, { size, backdrop }) => {
        const img = new Image()
        img.src = link.href
        await img.decode()
        const ctx = new OffscreenCanvas(size, size).getContext('2d')
        if (!ctx) throw new Error('2D drawing context unavailable')
        const at = (x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data]
        if (backdrop) {
          ctx.fillStyle = backdrop
          ctx.fillRect(0, 0, size, size)
        }
        const background = at(0, 0)
        ctx.drawImage(img, 0, 0, size, size)
        return {
          width: img.naturalWidth,
          background,
          corner: at(0, 0),
          center: at(size / 2, size / 2),
          star: at((5 * size) / 16, (3 * size) / 8),
        }
      },
      { size, backdrop },
    )
    if (rel === 'apple-touch-icon') expect(pixels.width).toBe(size)
    expect(pixels.corner).toEqual(backdrop ? pixels.background : [52, 49, 45, 255])
    for (const [channel, value] of ink.entries())
      expect(Math.abs((pixels.center[channel] ?? 0) - value)).toBeLessThanOrEqual(2)
    expect(pixels.star).toEqual(ivory)
  }
  await expect(icon).toHaveAttribute('src', '/mark.svg')
  const mark = await icon.evaluate((img: HTMLImageElement) => img.src)
  for (const [surface, colorScheme, color] of [
    ['eclipse', 'light', 'rgb(247, 243, 232)'],
    ['linen', 'light', 'rgb(29, 27, 25)'],
    ['night', 'dark', 'rgb(247, 243, 232)'],
    ['linen', 'dark', 'rgb(29, 27, 25)'],
    ['eclipse', 'dark', 'rgb(247, 243, 232)'],
  ] as const) {
    await page.emulateMedia({ colorScheme })
    await background(page, surface)
    await expect(page.locator('#categories [aria-pressed=true]')).toHaveCSS('color', color)
    await expect(brand.locator('path')).toHaveCSS('fill', color)
    await expect(page.locator('#next')).toHaveCSS('background-color', color)
    const star = await brand.evaluate((element) => {
      const style = getComputedStyle(element, '::before')
      return { mask: style.maskImage, color: style.backgroundColor, filter: style.filter }
    })
    expect(star, surface).toEqual({ mask: `url("${mark}")`, color, filter: 'none' })
  }
  const mask = await icon.evaluate(async (img: HTMLImageElement) => {
    await img.decode()
    const ctx = new OffscreenCanvas(40, 40).getContext('2d')
    if (!ctx) throw new Error('2D drawing context unavailable')
    ctx.drawImage(img, 0, 0, 40, 40)
    const pixels = ctx.getImageData(0, 0, 40, 40).data
    const accent = [...ctx.getImageData(14, 14, 1, 1).data]
    const opaque = (x: number, y: number) => (pixels[(y * 40 + x) * 4 + 3] ?? 0) > 127
    const quadrants = [0, 1, 2, 3].map((i) => {
      const point = (x: number, y: number) => opaque(i % 2 ? 39 - x : x, i >= 2 ? 39 - y : y)
      return {
        tips: point(12, 4) && point(4, 12),
        narrow: !point(11, 4) && !point(4, 11),
        notches: !point(5, 5) && !point(19, 5),
        diamond: !point(19, 19) && !point(16, 16) && point(15, 15) && point(18, 11),
      }
    })
    return { quadrants, accent }
  })
  expect(mask.accent).toEqual(ivory)
  expect(mask.quadrants).toEqual(
    Array.from({ length: 4 }, () => ({ tips: true, narrow: true, notches: true, diamond: true })),
  )
})

async function listen(page: Page) {
  return page.evaluateHandle(() => {
    let gain: GainNode | undefined
    let meter: AnalyserNode | undefined
    let source: AudioBufferSourceNode | undefined
    window.AudioContext = class extends AudioContext {
      override createGain() {
        gain = super.createGain()
        meter = this.createAnalyser()
        meter.fftSize = 16384
        gain.connect(meter)
        return gain
      }
      override createBufferSource() {
        source = super.createBufferSource()
        return source
      }
    }
    return {
      beats() {
        const buffer = source?.buffer
        if (!buffer) return []
        const beats: number[] = []
        const channel = buffer.getChannelData(0)
        for (const [i, amplitude] of channel.entries()) {
          const second = i / buffer.sampleRate
          if (Math.abs(amplitude) > 0.1 && second - (beats.at(-1) ?? -1) > 0.06) beats.push(second)
        }
        return beats
      },
      state: () => gain?.context.state,
      level: () => gain?.gain.value ?? 0,
      audible() {
        if (!meter || meter.context.state !== 'running') return false
        const signal = new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(signal)
        return signal.some((sample) => Math.abs(sample) > 0.01)
      },
    }
  })
}

test('watch ticking follows the escapement, camera, assembly and tab visibility', async ({ page }) => {
  let requests = 0
  page.on('request', (request) => {
    if (request.url().endsWith('.wav')) requests++
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#watch=1&stage=hands&caliber=sweep')
  await ready(page)
  const sound = await listen(page)
  const audible = () => sound.evaluate((probe) => probe.audible())
  const level = () => sound.evaluate((probe) => probe.level())
  const state = () => sound.evaluate((probe) => probe.state())
  const toggle = page.getByRole('switch', { name: 'Audio', exact: true })
  await page.locator('#menu').click()
  await expect(toggle).not.toBeChecked()
  expect(requests).toBe(0)
  expect(await state()).toBeUndefined()
  await toggle.click()
  await expect(toggle).toBeChecked()
  await expect.poll(audible).toBe(true)
  const beats = await sound.evaluate((probe) => probe.beats())
  expect(beats).toHaveLength(8)
  for (const [i, beat] of beats.entries()) {
    expect(beat).toBeGreaterThanOrEqual(i / beatsPerSecond)
    expect(beat).toBeLessThan(i / beatsPerSecond + 0.021)
  }
  const dial = await level()
  await page.locator('#flip').click()
  await expect.poll(level).toBeGreaterThan(dial + 0.1)
  await page.locator('#watch').press('+')
  await page.locator('#watch').press('+')
  await expect.poll(level).toBeGreaterThan(dial + 0.15)
  await page.locator('#explode').fill('1')
  await expect.poll(state).toBe('suspended')
  await page.locator('#explode').fill('0')
  await expect.poll(audible).toBe(true)
  const visibility = (hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
  await visibility(true)
  await expect.poll(state).toBe('suspended')
  await visibility(false)
  await expect.poll(audible).toBe(true)
  expect(requests).toBe(1)
  await page.reload()
  await ready(page)
  const restored = await listen(page)
  expect(requests).toBe(1)
  await page.locator('#menu').click()
  await expect(toggle).toBeChecked()
  await expect.poll(() => restored.evaluate((probe) => probe.audible())).toBe(true)
  await toggle.press('Space')
  await expect(toggle).not.toBeChecked()
  await expect.poll(() => restored.evaluate((probe) => probe.state())).toBe('closed')
})

test('switching off while ticks load prevents late playback', async ({ page }) => {
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/*.wav', async (route) => {
    await pending
    await route.continue()
  })
  await page.goto('/')
  await ready(page)
  const sound = await listen(page)
  await page.locator('#menu').click()
  const toggle = page.getByRole('switch', { name: 'Audio', exact: true })
  const loading = page.waitForRequest('**/*.wav')
  await toggle.click()
  await loading
  await toggle.click()
  const loaded = page.waitForResponse('**/*.wav')
  release()
  await loaded
  await waitForRender(page)
  expect(await sound.evaluate((probe) => probe.state())).toBe('closed')
  expect(await sound.evaluate((probe) => probe.beats())).toEqual([])
  await toggle.click()
  await expect.poll(() => sound.evaluate((probe) => probe.audible())).toBe(true)
})

test('mobile audio unlocks a suspended context, uses playback session and recovers after interruption', async ({
  page,
}) => {
  await page.goto('/')
  await ready(page)
  const probe = await page.evaluateHandle(() => {
    const session = { type: 'auto' }
    Object.defineProperty(navigator, 'audioSession', { configurable: true, value: session })
    let resumed = 0
    let fakeState: string | undefined = 'suspended'
    const Base = window.AudioContext
    let meter: AnalyserNode | undefined
    window.AudioContext = class extends Base {
      override get state() {
        return (fakeState ?? super.state) as AudioContextState
      }
      override createGain() {
        const gain = super.createGain()
        meter = this.createAnalyser()
        meter.fftSize = 16384
        gain.connect(meter)
        return gain
      }
      override resume() {
        resumed++
        fakeState = undefined
        return super.resume()
      }
    }
    return {
      sessionType: () => session.type,
      resumed: () => resumed,
      interrupt() {
        fakeState = 'interrupted'
      },
      audible() {
        if (!meter || meter.context.state !== 'running') return false
        const signal = new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(signal)
        return signal.some((sample) => Math.abs(sample) > 0.01)
      },
    }
  })
  await page.locator('#menu').click()
  const toggle = page.getByRole('switch', { name: 'Audio', exact: true })
  await toggle.click()
  expect(await probe.evaluate((p) => p.sessionType())).toBe('playback')
  expect(await probe.evaluate((p) => p.resumed())).toBeGreaterThanOrEqual(1)
  await expect.poll(() => probe.evaluate((p) => p.audible())).toBe(true)
  const beforeInterrupt = await probe.evaluate((p) => p.resumed())
  await probe.evaluate((p) => {
    p.interrupt()
    window.dispatchEvent(new Event('touchend'))
  })
  expect(await probe.evaluate((p) => p.resumed())).toBeGreaterThan(beforeInterrupt)
  await toggle.click()
  expect(await probe.evaluate((p) => p.sessionType())).toBe('auto')
})

test('desktop controls stay compact as the watch viewport grows', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#watch=1&stage=strap&band=leather&bezel=ceramic&crown=cabochon')
  await ready(page)
  for (const [width, height] of [
    [1280, 800],
    [1920, 1080],
    [2560, 1440],
    [3440, 1440],
    [3840, 2160],
  ] as const) {
    await page.setViewportSize({ width, height })
    const panel = page.locator('#designer')
    const scale = await panel.evaluate((root) => {
      const find = (selector: string) => {
        const element = document.querySelector<HTMLElement>(selector)
        if (!element) throw new Error(selector)
        return element
      }
      const choices = find('#choices')
      return {
        width: root.clientWidth,
        type: parseFloat(getComputedStyle(find('#categories button[aria-pressed=true]')).fontSize),
        logo: parseFloat(getComputedStyle(find('.brand'), '::before').width),
        title: parseFloat(getComputedStyle(find('#stage')).fontSize),
        sample: find('#band-options span').offsetHeight,
        button: find('#next').clientHeight,
        overflow: choices.scrollHeight - choices.clientHeight,
      }
    })
    expect(scale.width).toBeGreaterThanOrEqual(352)
    expect(scale.width).toBeLessThanOrEqual(450)
    expect(scale.type).toBeGreaterThanOrEqual(13)
    expect(scale.type).toBeLessThan(15)
    expect(scale.logo).toBeGreaterThanOrEqual(20)
    expect(scale.logo).toBeLessThan(25)
    expect(scale.title).toBeLessThan(39)
    expect(scale.sample).toBeGreaterThanOrEqual(32)
    expect(scale.button).toBeGreaterThanOrEqual(38)
    expect(scale.button).toBeLessThanOrEqual(44)
    expect(scale.overflow).toBeLessThanOrEqual(1)
    await expect(panel).toBeInViewport({ ratio: 1 })
  }
  await page.locator('[data-category=hide]').click()
  for (const row of ['#categories', '#hide-options']) {
    await expect(page.locator(row + ' [aria-pressed=true]')).toHaveCSS('text-decoration-line', 'none')
  }
  const progress = page.getByRole('progressbar', { name: 'Assembly progress' })
  await expect(progress).toHaveAttribute('aria-valuemax', '5')
  await expect(progress).toHaveAttribute('aria-valuenow', '5')
  await expect(progress.locator('i').nth(4)).toHaveClass('current')
  await page.locator('#back').click()
  await expect(progress).toHaveAttribute('aria-valuenow', '4')
  await expect(progress.locator('i').nth(3)).toHaveClass('current')
  await expect(page.locator('#metal-options button:visible').first()).toHaveText('Stainless steel')
  await page.setViewportSize({ width: 1024, height: 668 })
  const tabs = page.locator('#categories')
  await expect(tabs.locator('button:visible')).toHaveCount(8)
  expect(await tabs.evaluate((row) => row.scrollWidth - row.clientWidth)).toBeLessThanOrEqual(1)
})

async function reveal(page: Page, key: string) {
  const option = page.locator('[data-key=' + key + ']')
  const part = await option.evaluate((b) => b.closest<HTMLElement>('[data-part]')?.dataset.part)
  if (!part) throw new Error('Option missing part group')
  const group = page.locator('[data-category=' + part + ']')
  if ((await group.getAttribute('aria-pressed')) !== 'true') await group.click()
  if (part === 'caliber' && !(await option.isVisible()))
    await page.locator('[data-fit=' + fitGroup(key as Design['caliber']) + ']').click()
  return option
}
async function openDesigner(page: Page) {
  await ready(page)
  for (let i = 0; i < 5; i++) await page.locator('#next').click()

  await expect(page.locator('#stage')).toHaveText('Edit watch')
}

async function edit(page: Page, key: string) {
  await page.locator('#stage').click()
  await page.locator('[data-step=' + key + ']').click()
}

async function menu(page: Page, id: string) {
  await page.locator('#menu').click()
  await page.locator('#' + id).click()
}

async function background(page: Page, surface: string) {
  await page.locator('#menu').click()
  await page.locator('[data-lighting=' + surface + ']').click()
  await page.keyboard.press('Escape')
}

async function stored(page: Page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as unknown, storageKey)
}

async function waitForRender(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      }),
  )
}

async function frame(page: Page) {
  await waitForRender(page)
  const area = await page.locator('#watch').boundingBox()
  if (!area) throw new Error('Missing watch')
  return page.screenshot({
    style: '#designer,.explode,header{opacity:0!important}',
    clip: {
      x: Math.floor(area.x + area.width / 2) - 285,
      y: Math.floor(area.y + area.height / 2) - 282,
      width: 570,
      height: 565,
    },
  })
}

async function fractionChanged(page: Page, reference: Buffer) {
  return changedPixels(page, reference, await frame(page))
}
async function changedPixels(page: Page, reference: Buffer, current: Buffer, fitViewport = false) {
  return page.evaluate(
    async ([previous, next, fit]) => {
      const pixels = async (png: string) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + png
        await image.decode()
        const width = fit ? innerWidth : image.width
        const height = fit ? innerHeight : image.height
        const ctx = new OffscreenCanvas(width, height).getContext('2d')
        if (!ctx) throw new Error('2D canvas unavailable')
        ctx.drawImage(image, 0, 0, width, height)
        return ctx.getImageData(0, 0, width, height).data
      }
      const [a, b] = await Promise.all([pixels(previous), pixels(next)])
      let changed = 0
      for (const [i, channel] of a.entries()) {
        if (Math.abs(channel - (b[i] ?? 0)) > 8) changed++
      }
      return changed / a.length
    },
    [reference.toString('base64'), current.toString('base64'), fitViewport] as const,
  )
}

function trackPrograms(page: Page) {
  return page.locator('#watch').evaluateHandle((canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext('webgl2')
    if (!gl) throw new Error('Missing WebGL context')
    const link = gl.linkProgram.bind(gl)
    const info = gl.getProgramInfoLog.bind(gl)
    const count = { programs: 0, firstUses: 0 }
    gl.getProgramInfoLog = (program) => {
      count.firstUses++
      return info(program)
    }
    gl.linkProgram = (program) => {
      count.programs++
      link(program)
    }
    return count
  })
}

test('the first assembly pass uses programs linked and drawn before the builder is ready', async ({
  page,
}) => {
  await page.goto('/')
  await ready(page)
  const linked = await trackPrograms(page)
  for (const stage of ['dial', 'hands', 'metal', 'strap']) {
    await page.locator('#next').click()
    await waitForRender(page)
    await expect(page.locator('#watch')).not.toHaveAttribute('data-installing', stage)
    expect(await linked.evaluate((count) => count), stage).toEqual({ programs: 0, firstUses: 0 })
    const positions = await page
      .locator('#choices [data-part]:visible button:visible')
      .evaluateAll((buttons) =>
        buttons.map((button) => {
          const icon = button.querySelector('span')
          const style = icon ? getComputedStyle(icon) : getComputedStyle(button, '::before')
          return style.backgroundImage.includes('.webp') ? style.backgroundPosition : ''
        }),
      )
    expect(positions.length, stage).toBeGreaterThan(1)
    expect(positions, stage).not.toContain('')
    expect(new Set(positions).size, stage).toBe(positions.length)
    if (stage === 'strap')
      await expect(page.locator('#band-options span').first()).toHaveCSS('border-radius', '0px')
    if (stage === 'dial' || stage === 'metal') {
      const circles = await page
        .locator('#choices .samples:visible button:visible')
        .evaluateAll(async (buttons) => {
          const tiles = buttons.map((button) => getComputedStyle(button, '::before'))
          const url = tiles[0]?.backgroundImage.match(/^url\("(.+)"\)$/)?.[1]
          if (!url) return false
          const image = new Image()
          image.src = url
          await image.decode()
          const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')
          if (!ctx) return false
          ctx.drawImage(image, 0, 0)
          const pixels = ctx.getImageData(0, 0, image.width, image.height).data
          const grid = parseFloat(tiles[0]?.backgroundSize ?? '') / 100
          const size = image.width / grid
          if (!Number.isInteger(grid) || size !== 96 || image.height !== image.width) return false
          const alpha = (x: number, y: number) =>
            pixels[4 * (Math.round(x) + image.width * Math.round(y)) + 3]
          return tiles.every((tile) => {
            const x = (parseFloat(tile.backgroundPositionX) * (image.width - size)) / 100
            const y = (parseFloat(tile.backgroundPositionY) * (image.height - size)) / 100
            return (
              tile.boxShadow === 'none' &&
              tile.borderRadius === '0px' &&
              alpha(x + 2, y + 2) === 0 &&
              alpha(x + size / 2, y + size / 2) === 255
            )
          })
        })
      expect(circles, stage).toBe(true)
    }
  }
})

test('dial finishes switch between shader families without linking new programs', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await ready(page)
  const links = await trackPrograms(page)
  await page.locator('#next').click()
  const midnight = await frame(page)
  for (const key of ['ripple', 'sand', 'motherPearl', 'onyx', 'midnight']) {
    await page.locator('#dial-options [data-key=' + key + ']').click()
    const change = await fractionChanged(page, midnight)
    if (key === 'midnight') expect(change).toBeLessThan(0.001)
    else expect(change, key).toBeGreaterThan(0.04)
    expect(await links.evaluate((count) => count.programs), key).toBe(0)
  }
})

test('the crown winds by drag or keyboard without moving the camera or disturbing a frozen assembly', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await ready(page)
  const watch = page.locator('#watch')
  const box = await watch.boundingBox()
  if (!box) throw new Error('Missing watch viewport')
  const x = box.x + box.width / 2 - 251
  const y = box.y + box.height / 2 - 87
  const start = await frame(page)
  await page.mouse.move(x, y)
  await expect(watch).toHaveCSS('cursor', 'ns-resize')
  await page.mouse.down()
  await page.mouse.move(x, y - 84, { steps: 9 })
  await page.mouse.up()
  await expect(watch).not.toHaveAttribute('data-orbit', '')
  expect(await fractionChanged(page, start)).toBeGreaterThan(0.002)
  const moved = await frame(page)
  await watch.press('w')
  expect(await fractionChanged(page, moved)).toBeGreaterThan(0.002)
  const active = await frame(page)
  await page.locator('#explode').press('End')
  const frozen = await frame(page)
  await watch.press('w')
  expect(await fractionChanged(page, frozen)).toBeLessThan(0.0001)
  await page.locator('#explode').press('Home')
  expect(await fractionChanged(page, active)).toBeLessThan(0.0001)
})

async function dragWatch(page: Page, dx: number, dy: number, alt = false) {
  const box = await page.locator('#watch').boundingBox()
  if (!box) throw new Error('Missing watch')
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  if (alt) await page.keyboard.down('Alt')
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 4 })
  await page.mouse.up()
  if (alt) await page.keyboard.up('Alt')
}

test('ordinary drags, separation and flipping preserve an intentional diagonal', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.goto('/#watch=1&band=trio&indices=summitLume')
  await ready(page)
  const originalView = await frame(page)
  await dragWatch(page, 90, 0, true)
  const diagonal = await frame(page)
  expect(await changedPixels(page, originalView, diagonal)).toBeGreaterThan(0.1)
  await page.mouse.move(640, 360)
  await page.mouse.down()
  for (const [x, y] of [
    [778, 360],
    [778, 480],
    [640, 480],
    [640, 360],
  ] as const)
    await page.mouse.move(x, y, { steps: 4 })
  await page.mouse.up()
  expect(await fractionChanged(page, diagonal)).toBeLessThan(0.001)
  const slider = page.locator('#explode')
  await slider.press('End')
  await menu(page, 'flip')
  await expect(page.locator('#watch')).toHaveAttribute('data-side', 'back')
  await menu(page, 'flip')
  await slider.press('Home')
  expect(await fractionChanged(page, diagonal)).toBeLessThan(0.001)
  await menu(page, 'center')
  expect(await fractionChanged(page, originalView)).toBeLessThan(0.001)
})

test('separation preserves the chosen orbit and macro framing', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#watch=1&caliber=sweep&band=taper')
  await ready(page)
  const watch = page.locator('#watch')
  const slider = page.locator('#explode')
  const rotate = async () => {
    for (let i = 0; i < 4; i++) await watch.press('ArrowLeft')
  }
  await rotate()
  await slider.press('End')
  const rotated = await frame(page)
  await menu(page, 'center')
  await waitForRender(page)
  await slider.press('End')
  await rotate()
  expect(await fractionChanged(page, rotated)).toBeLessThan(0.001)
  await slider.press('Home')
  await watch.dblclick({ position: { x: 390, y: 325 } })
  const close = await frame(page)
  await slider.press('PageUp')
  await waitForRender(page)
  await expect(watch).toHaveAttribute('data-close', '')
  await slider.press('Home')
  expect(await fractionChanged(page, close)).toBeLessThan(0.001)
})

test('all stages scrub continuously, freeze in place and reassemble exactly', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 12, 7, 32, 21))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await ready(page)
  await expect(
    page.locator(
      '#bench,#design,#guide,#parts,#remaining,#light,#wind,#earlier,#later,#local,#regulate,#tuning,#rate,#sync',
    ),
  ).toHaveCount(0)
  const slider = page.getByRole('slider', { name: 'Exploded view' })
  const baseline = await frame(page)
  await slider.press('End')
  expect(await fractionChanged(page, baseline)).toBeGreaterThan(0.2)
  const opened = await frame(page)
  await page.clock.setFixedTime(new Date(2026, 0, 12, 7, 32, 23))
  expect(await fractionChanged(page, opened)).toBeLessThan(0.00005)
  await page.clock.setFixedTime(new Date(2026, 0, 12, 7, 32, 21))
  await slider.press('Home')
  expect(await fractionChanged(page, baseline)).toBeLessThan(0.00005)
  await slider.press('End')
  await page.locator('[data-key=automatic]').click()
  await expect(slider).toHaveValue('100')
  const automatic = await frame(page)
  await menu(page, 'flip')
  expect(await fractionChanged(page, automatic)).toBeGreaterThan(0.04)
  for (const part of ['dial', 'hands', 'metal', 'strap', 'complete']) {
    await page.locator('#next').click()
    await expect(page.locator('body')).toHaveAttribute('data-stage', part)

    await expect(slider).toBeVisible()
    await expect(slider).toHaveValue('0')
    const closed = await frame(page)
    await slider.press('End')
    const expanded = await frame(page)
    expect(await changedPixels(page, closed, expanded), part).toBeGreaterThan(0.08)
    for (let i = 0; i < 4; i++) await slider.press('PageDown')
    const partlyOpen = await frame(page)
    expect(await changedPixels(page, partlyOpen, expanded), part).toBeGreaterThan(0.015)
    await slider.press('Home')
    expect(await fractionChanged(page, closed), part).toBeLessThan(0.0001)
    await slider.press('End')
  }
  await edit(page, 'caliber')
  await expect(slider).toHaveValue('0')
  await expect(page.locator('[data-key=automatic]')).toHaveAttribute('aria-pressed', 'true')

  await menu(page, 'reset')
  expect(await fractionChanged(page, baseline)).toBeLessThan(0.00005)
})

test('renders WebGL 2, tracks local time, flips and accepts a drag during a camera transition', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 0, 12, 7, 32, 21))
  await page.goto('/#watch=1')
  await ready(page)
  const canvas = page.locator('#watch')
  expect(await canvas.evaluate((c) => c instanceof HTMLCanvasElement && !!c.getContext('webgl2'))).toBe(true)
  const before = await frame(page)
  expect(before.byteLength).toBeGreaterThan(50000)
  await page.clock.setFixedTime(new Date(2026, 0, 12, 7, 32, 22))
  await expect.poll(() => fractionChanged(page, before)).toBeGreaterThan(0.00008)

  await menu(page, 'flip')
  await expect(canvas).toHaveAttribute('data-side', 'back')
  await page.waitForTimeout(960)
  const back = await frame(page)
  expect(back.equals(before)).toBe(false)

  await menu(page, 'center')
  await page.mouse.move(326, 351)
  await page.mouse.down()
  await page.mouse.move(356, 414)
  await page.mouse.up()
  const interrupted = await frame(page)
  await page.waitForTimeout(920)
  expect(await fractionChanged(page, interrupted)).toBeLessThan(0.00005)
  expect(interrupted.equals(back)).toBe(false)
})

test('edits preserve an orbit and macro framing, persist on refresh, and reset', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 47))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await openDesigner(page)
  await edit(page, 'dial')
  const canvas = page.locator('#watch')
  await canvas.press('ArrowRight')

  await canvas.dblclick()
  const macro = await frame(page)
  await page.getByRole('button', { name: 'Forest sunburst' }).click()
  expect(await fractionChanged(page, macro)).toBeGreaterThan(0.1)
  await page.getByRole('button', { name: 'Midnight sunburst' }).click()
  expect(await fractionChanged(page, macro)).toBeLessThan(0.00005)
  await expect(page.locator('#watch')).toHaveAttribute('data-close', '')
  const choices = [
    ['dial', 'Silver guilloché'],
    ['metal', 'Rose gold'],
    ['strap', 'Cognac'],
  ] as const
  for (const [part, name] of choices) {
    if (part !== 'dial') await edit(page, part)
    if (part === 'strap') await page.locator('[data-category=strap]').click()
    await page.getByRole('button', { name, exact: true }).click()
  }
  await page.reload()
  await ready(page)
  for (const [part, name] of choices) {
    await edit(page, part)
    if (part === 'strap') await page.locator('[data-category=strap]').click()
    await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true')
  }

  await menu(page, 'reset')
  expect(await stored(page)).toEqual(original)
  await expect(page.locator('body')).toHaveAttribute('data-stage', 'caliber')
})
test('changing profiles, bezels, dial, hands and bracelet updates real geometry and persists', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.goto('/')
  await openDesigner(page)
  const pick = async (key: string) => {
    const option = await reveal(page, key)
    const before = await frame(page)
    await option.click()
    await expect(option).toHaveAttribute('aria-pressed', 'true')
    expect(await fractionChanged(page, before), key).toBeGreaterThan(0.0008)
  }
  await edit(page, 'caliber')
  await pick('gilt')
  await edit(page, 'metal')
  for (const key of ['cushion', 'octagon', 'tonneau', 'round', 'cushion', 'fluted', 'stepped'])
    await pick(key)
  await edit(page, 'dial')
  for (const key of ['wine', 'arabic', 'dots']) await pick(key)
  await edit(page, 'hands')
  await pick('baton')
  await pick('gold')
  await edit(page, 'strap')
  await pick('trio')
  await pick('five')
  await pick('sun')
  await expect(page.locator('[data-part=strap]')).toBeHidden()
  await page.locator('#next').click()
  const finished = await frame(page)
  await page.reload()
  await ready(page)

  expect(await stored(page)).toMatchObject({ band: 'five', accent: 'sun' })
  expect(await fractionChanged(page, finished)).toBeLessThan(0.00005)
})

test('assembly arrows name their destinations and stay clear of progress on small screens', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  await ready(page)
  const back = page.locator('#back')
  const next = page.locator('#next')
  const stages = ['Movement', 'Dial', 'Hands', 'Case', 'Strap']
  await expect(back).toBeHidden()
  for (const [index, label] of stages.entries()) {
    await expect(page.locator('#stage')).toHaveText(label)
    const previous = stages[index - 1]
    if (previous) {
      await expect(back).toHaveText(previous)
      await expect(back).toHaveAccessibleName('Back to ' + previous)
      const [left, progress, right] = await page.locator('nav > *').evaluateAll((items) =>
        items.map((el) => {
          const { left, right } = el.getBoundingClientRect()
          return { left, right }
        }),
      )
      if (!left || !right || !progress) throw new Error('Missing assembly controls')
      expect(left.right).toBeLessThan(progress.left)
      expect(progress.right).toBeLessThan(right.left)
      await back.click()
      await expect(page.locator('#stage')).toHaveText(previous)
      await next.click()
    }
    await expect(next).toHaveText(stages[index + 1] ?? 'Finish')
    await next.click()
  }
  await edit(page, 'metal')
  await expect(back).toHaveText('Hands')
  await back.click()
  await expect(back).toHaveText('Dial')
  await expect(next).toHaveText('Done')
  await next.click()
  await expect(page.locator('#stage')).toHaveText('Edit watch')
})

test('minute previews use distinct blades and Match hour follows the selected style', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#watch=1&stage=hands&hands=leaf')
  await ready(page)
  const previews = (group: string) =>
    page.locator('#' + group + '-options span').evaluateAll((icons) =>
      icons.map((icon) => {
        const style = getComputedStyle(icon)
        return style.backgroundImage.includes('.webp') ? style.backgroundPosition : ''
      }),
    )
  const expectMatch = async (key: string) => {
    const position = await page
      .locator('[data-key=' + key + '] span')
      .evaluate((icon) => getComputedStyle(icon).backgroundPosition)
    await expect(page.locator('[data-key=pair] span')).toHaveCSS('background-position', position)
  }
  const hour = await previews('hands')
  await page.locator('[data-category=minutes]').click()
  const [, ...minute] = await previews('minutes')
  expect(minute).toHaveLength(hour.length)
  expect(new Set([...hour, ...minute]).size).toBe(hour.length * 2)
  expect([...hour, ...minute]).not.toContain('')
  await expectMatch('minuteLeaf')
  await (await reveal(page, 'lantern')).click()
  await page.locator('[data-category=minutes]').click()
  await expect(page.locator('[data-key=pair]')).toHaveAttribute('aria-pressed', 'true')
  await expectMatch('minuteLantern')
  await page.locator('[data-key=minuteSword]').click()
  await (await reveal(page, 'pomme')).click()
  await page.locator('[data-category=minutes]').click()
  await expect(page.locator('[data-key=minuteSword]')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('[data-key=pair]').click()
  await page.reload()
  await ready(page)
  await page.locator('[data-category=minutes]').click()
  await expect(page.locator('[data-key=pair]')).toHaveAttribute('aria-pressed', 'true')
  await expectMatch('minutePomme')
})

test('new builds require sequential assembly and keep all selected parts on reload', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.goto('/')
  await ready(page)
  await expect(page.locator('#library,#designs,#finish')).toHaveCount(0)
  await expect(page.locator('[data-step=strap]')).toBeDisabled()
  await expect(page.locator('[data-step=metal]')).toBeDisabled()
  await expect(page.locator('[data-step=dial]')).toBeEnabled()
  await expect(page.locator('#rotor-options')).toBeHidden()
  const pick = async (key: string) => {
    const item = await reveal(page, key)
    await item.click()
    await expect(item).toHaveAttribute('aria-pressed', 'true')
  }
  for (const parts of [
    ['automatic', 'pearl', 'giltHead', 'slateRotor'],
    ['blueIce', 'wedges', 'beads'],
    ['alpha', 'spark', 'redTip'],
    ['lyre', 'coin', 'box'],
    ['rice', 'blush'],
  ]) {
    for (const key of parts) await pick(key)
    await page.locator('#next').click()
  }
  const before = await frame(page)
  await page.reload()
  await ready(page)
  expect(await fractionChanged(page, before)).toBeLessThan(0.0001)

  expect(await stored(page)).toMatchObject({
    stage: 'complete',
    caliber: 'automatic',
    machining: 'pearl',
    screw: 'giltHead',
    rotor: 'slateRotor',
    dial: 'blueIce',
    indices: 'wedges',
    track: 'beads',
    hands: 'alpha',
    pointer: 'spark',
    accentHand: 'redTip',
    shape: 'lyre',
    bezel: 'coin',
    glass: 'box',
    band: 'rice',
    accent: 'blush',
  })
})

test('case and dial edits filter conflicting choices and textures change the render', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.goto('/')
  await ready(page)
  await openDesigner(page)
  const step = (key: string) => edit(page, key)
  const option = (key: string) => page.locator('[data-key=' + key + ']')
  await step('dial')
  await (await reveal(page, 'argent')).click()
  await step('hands')
  await (await reveal(page, 'blued')).click()
  await step('metal')
  await (await reveal(page, 'rose')).click()
  await (await reveal(page, 'fluted')).click()
  await (await reveal(page, 'octagon')).click()
  await page.locator('[data-category=bezel]').click()
  await expect(option('satin')).toHaveAttribute('aria-pressed', 'true')
  await expect(option('fluted')).toBeHidden()
  await step('dial')
  await (await reveal(page, 'lagoon')).click()
  await step('hands')
  await page.locator('[data-category=handMetal]').click()
  await expect(option('blued')).toBeHidden()
  await expect(option('pink')).toHaveAttribute('aria-pressed', 'true')
  const before = await frame(page)
  await (await reveal(page, 'contrast')).click()
  expect(await fractionChanged(page, before)).toBeGreaterThan(0.01)
  await step('strap')
  const strap = await page.locator('#watch').screenshot()
  await (await reveal(page, 'suede')).click()
  expect(strap.equals(await page.locator('#watch').screenshot())).toBe(false)
  await (await reveal(page, 'trio')).click()
  await page.locator('[data-category=accent]').click()
  await expect(option('blush')).toBeHidden()
  await expect(option('white')).toBeVisible()
  await (await reveal(page, 'white')).click()
  await step('metal')
  await (await reveal(page, 'steel')).click()
  await step('strap')
  await page.locator('[data-category=accent]').click()
  await expect(option('matching')).toHaveAttribute('aria-pressed', 'true')
})

async function magnifyLink(page: Page) {
  const watch = page.locator('#watch')
  await watch.press('-')
  await watch.press('-')
  await dragWatch(page, 30, 0, true)
  await dragWatch(page, -51, -52)
  const bounds = await watch.boundingBox()
  if (!bounds) throw new Error('Missing watch')
  const center = Math.round(bounds.width / 2)
  await watch.dblclick({ position: { x: center + 54, y: 170 } })
  await watch.press('=')
  await expect(page.locator('#watch')).toHaveAttribute('data-close', '')
  return bounds.x + center
}

test('polished shoulders reflect the finish of the adjacent bracelet links', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  const bracelet = async (metal: string, accent: string) => {
    await page.goto('/#watch=1&caliber=manual&band=trio&metal=' + metal + '&accent=' + accent)
    await ready(page)
    await expect(page.locator('#stage')).toHaveText('Edit watch')
    await edit(page, 'strap')
    await magnifyLink(page)
    return (await frame(page)).toString('base64')
  }
  const steel = await bracelet('steel', 'matching')
  const blush = await bracelet('steel', 'blush')
  const black = await bracelet('graphite', 'blush')
  const change = await page.evaluate(
    async (photos) => {
      const pixels = async (png: string) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + png
        await image.decode()
        const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')
        if (!ctx) throw new Error('2D drawing context unavailable')
        ctx.drawImage(image, 0, 0)
        return ctx.getImageData(0, 0, image.width, image.height)
      }
      const [first, warm, dark] = await Promise.all([
        pixels(photos.steel),
        pixels(photos.blush),
        pixels(photos.black),
      ])
      const redChange = (i: number) => (warm.data[i] ?? 0) - (dark.data[i] ?? 0)
      const chroma = (image: ImageData, i: number) => (image.data[i] ?? 0) - (image.data[i + 2] ?? 0)
      let reflected = 0,
        neutral = 0
      const stride = warm.width * 4
      for (let y = 2; y < warm.height - 2; y++)
        for (let x = 2; x < warm.width - 2; x++) {
          const i = y * stride + x * 4
          if (
            redChange(i) < 13 ||
            redChange(i - 8) < 10 ||
            redChange(i + 8) < 10 ||
            redChange(i - stride * 2) < 10 ||
            redChange(i + stride * 2) < 10
          )
            continue
          const shift = chroma(warm, i) - chroma(first, i)
          if (shift > 8) reflected++
          if (Math.abs(shift) < 2) neutral++
        }
      return { reflected, neutral }
    },
    { steel, blush, black },
  )
  expect(change.reflected).toBeGreaterThan(400)
  expect(change.neutral).toBeGreaterThan(change.reflected * 3)
})

test('direct reflections move across a polished bracelet link without abrupt spokes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await ready(page)
  for (let step = 0; step < 4; step++) await page.locator('#next').click()
  await (await reveal(page, 'trio')).click()
  const center = await magnifyLink(page)
  const centerLink = { x: center + 142, y: 266, width: 80, height: 68 }
  const fittedLink = { x: center + 96, y: 423, width: 80, height: 23 }
  const sampleReflection = async (clip: typeof centerLink) => {
    await waitForRender(page)
    const photo = await page.screenshot({ clip })
    return page.evaluate(async (png) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + png
      await image.decode()
      const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')
      if (!ctx) throw new Error('2D canvas unavailable')
      ctx.drawImage(image, 0, 0)
      const { data, width, height } = ctx.getImageData(0, 0, image.width, image.height)
      const value = (x: number, y: number) => {
        const i = 4 * (y * width + x)
        return ((data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0)) / 3
      }
      let peak = 0,
        total = 0
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const here = value(x, y)
          total += here
          if (x > 0) peak = Math.max(peak, Math.abs(here - value(x - 1, y)))
          if (y > 0) peak = Math.max(peak, Math.abs(here - value(x, y - 1)))
        }
      return { peak, mean: total / (width * height) }
    }, photo.toString('base64'))
  }
  const faces = [centerLink, fittedLink]
  const direct = new Map<typeof centerLink, number>()
  for (const face of faces) {
    const reflection = await sampleReflection(face)
    expect(reflection.peak).toBeLessThan(20)
    direct.set(face, reflection.mean)
  }

  for (const angle of [130, -130]) {
    await lightingAngle(page, angle)
    await magnifyLink(page)
    for (const [face, mean] of direct) {
      const rotated = await sampleReflection(face)
      expect(rotated.peak).toBeLessThan(20)
      expect(mean - rotated.mean).toBeGreaterThan(25)
    }
  }
})

test('crossing the edge-on angle in either direction keeps the case lighting continuous', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.goto('/#watch=1&band=facet&glass=dome')
  await ready(page)
  const canvas = page.locator('#watch')
  const box = await canvas.boundingBox()
  if (!box) throw new Error('Missing watch')
  const y = box.y + box.height / 2
  let front = box.x + box.width / 2
  let rear = front - Math.min(box.width, box.height) * 0.4
  await page.mouse.move(front, y)
  await page.mouse.down()
  while (front - rear > 0.04) {
    const x = (front + rear) / 2
    await page.mouse.move(x, y)
    await waitForRender(page)
    if ((await canvas.getAttribute('data-side')) === 'front') front = x
    else rear = x
  }
  await page.mouse.move(front, y)
  await expect(canvas).toHaveAttribute('data-side', 'front')
  const before = await frame(page)
  await page.mouse.move(rear, y)
  await expect(canvas).toHaveAttribute('data-side', 'back')
  const after = await frame(page)
  expect(await changedPixels(page, before, after)).toBeLessThan(0.015)
  await page.mouse.move(front, y)
  await expect(canvas).toHaveAttribute('data-side', 'front')
  expect(await fractionChanged(page, after)).toBeLessThan(0.015)
  await page.mouse.up()
})

test('the domed crystal keeps the minute hand continuous at a steep viewing angle', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.goto(
    '/#watch=1&caliber=sweep&shape=pebble&size=compact&bezel=smooth&dial=onyx&indices=summitLume&hands=lantern&minutes=minutePencil&track=precision&pointer=pip&band=taper&glass=dome',
  )
  await ready(page)
  await dragWatch(page, -3, 0, true)
  await dragWatch(page, -150, 81)
  const shot = await frame(page)
  const dimmest = await page.evaluate(async (png) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + png
    await image.decode()
    const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')
    if (!ctx) throw new Error('2D canvas unavailable')
    ctx.drawImage(image, 0, 0)
    const pixels = ctx.getImageData(0, 0, image.width, image.height).data
    const spine = Array.from({ length: 48 }, (_, i) => {
      const column = 271 + i
      const row = Math.round(255 - 0.5 * i)
      let brightest = 0
      for (let j = row - 6; j <= row + 6; j++)
        brightest = Math.max(brightest, pixels[(j * image.width + column) * 4 + 1] ?? 0)
      return brightest
    })
    return Math.min(...spine)
  }, shot.toString('base64'))
  expect(dimmest).toBeGreaterThan(120)
})

test('crystal profiles change the refracted dial at an oblique angle', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.goto('/')
  await openDesigner(page)
  await edit(page, 'metal')
  const canvas = page.locator('#watch')
  for (let i = 0; i < 6; i++) await canvas.press('ArrowLeft')
  const dome = await frame(page)
  await (await reveal(page, 'box')).click()
  expect(await fractionChanged(page, dome)).toBeGreaterThan(0.015)
  const box = await frame(page)
  await (await reveal(page, 'low')).click()
  expect(await fractionChanged(page, box)).toBeGreaterThan(0.015)
  await expect(canvas).toHaveAttribute('data-orbit', '')
})

test('grain and stitches update on a magnified leather fold and rubber omits stitching', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.goto('/')
  await openDesigner(page)
  await edit(page, 'strap')
  const watch = page.locator('#watch')
  const bounds = await watch.boundingBox()
  if (!bounds) throw new Error('Watch viewport unavailable')
  await watch.dblclick({ position: { x: bounds.width * 0.63, y: bounds.height * 0.15 } })
  await expect(page.locator('#watch')).toHaveAttribute('data-close', '')
  const tonal = await frame(page)
  for (const hide of ['croc', 'suede']) {
    await (await reveal(page, hide)).click()
    expect(await fractionChanged(page, tonal)).toBeGreaterThan(0.04)
  }
  await (await reveal(page, 'calf')).click()
  expect(await fractionChanged(page, tonal)).toBeLessThan(0.0001)
  await (await reveal(page, 'cream')).click()
  expect(await fractionChanged(page, tonal)).toBeGreaterThan(0.001)
  await (await reveal(page, 'tone')).click()
  expect(await fractionChanged(page, tonal)).toBeLessThan(0.0001)
  await (await reveal(page, 'rubber')).click()
  await expect(page.locator('#seam-options')).toBeHidden()
  expect(await fractionChanged(page, tonal)).toBeGreaterThan(0.08)
  await (await reveal(page, 'leather')).click()
  expect(await fractionChanged(page, tonal)).toBeLessThan(0.0001)
})

test('strap finishes stay distinct in one color and reuse the loaded shaders', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#watch=1&stage=strap&strap=stone&band=leather')
  await ready(page)
  const programs = await trackPrograms(page)
  const watch = page.locator('#watch')
  const box = await watch.boundingBox()
  if (!box) throw new Error('Watch viewport unavailable')
  await watch.dblclick({ position: { x: box.width * 0.63, y: box.height * 0.15 } })
  await expect(watch).toHaveAttribute('data-close', '')
  const leather = await frame(page)
  let previous = leather
  for (const band of ['textile', 'sail', 'silk', 'rubber', 'tide', 'reef', 'trio', 'milanese', 'leather']) {
    await (await reveal(page, band)).click()
    const current = await frame(page)
    expect(await changedPixels(page, previous, current), band).toBeGreaterThan(0.04)
    expect(await programs.evaluate((count) => count.programs), band).toBe(0)
    previous = current
  }
  expect(await changedPixels(page, leather, previous)).toBeLessThan(0.001)
})

test('espresso alligator keeps its dye and visible grain under the studio light', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 850 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#watch=1&band=leather&hide=croc&strap=espresso&dial=ivory')
  await ready(page)
  const watch = page.locator('#watch')
  await watch.dblclick({ position: { x: 708, y: 50 } })
  await expect(watch).toHaveAttribute('data-close', '')
  await waitForRender(page)
  const betweenStitches = { x: 504, y: 111, width: 240, height: 288 }
  const photo = await page.screenshot({ clip: betweenStitches })
  const sample = await page.evaluate(async (png) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + png
    await image.decode()
    const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')
    if (!ctx) throw new Error('2D canvas unavailable')
    ctx.drawImage(image, 0, 0)
    const { data } = ctx.getImageData(0, 0, image.width, image.height)
    const green = data.filter((_, i) => i % 4 === 1).sort()
    const percentile = (q: number) => green[Math.floor(q * green.length)] ?? 0
    return { highlight: percentile(0.95), contrast: percentile(0.95) - percentile(0.05) }
  }, photo.toString('base64'))
  expect(sample.highlight).toBeLessThan(125)
  expect(sample.contrast).toBeGreaterThan(25)
})

test('a previously adjusted watch follows local time across reloads and keeps its design', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const start = new Date(2026, 0, 12, 10, 8, 37)
  await page.clock.setFixedTime(start)
  await page.goto('/')
  await ready(page)
  await page.locator('[data-key=automatic]').click()
  await openDesigner(page)
  const baseline = await frame(page)
  const regulation = { rate: 19, epoch: start.getTime(), offset: -7 }
  await page.evaluate(
    ({ key, build }) => {
      localStorage.setItem(key, JSON.stringify(build))
    },
    {
      key: storageKey,
      build: { ...original, caliber: 'automatic', stage: 'complete', regulation },
    },
  )
  await page.clock.setFixedTime(new Date(2026, 0, 13, 10, 8, 37))
  await page.reload()
  await ready(page)
  expect(await fractionChanged(page, baseline)).toBeLessThan(0.00005)
  await page.clock.setFixedTime(new Date(2026, 0, 13, 10, 8, 38))
  await expect.poll(() => fractionChanged(page, baseline)).toBeGreaterThan(0.00008)

  await edit(page, 'dial')
  await (await reveal(page, 'salmon')).click()
  const saved = await page.evaluate((key) => localStorage.getItem(key), storageKey)
  expect(saved).not.toContain('regulation')
})

test.describe('GMT display', () => {
  test.use({ timezoneId: 'America/New_York', reducedMotion: 'reduce' })

  test('the 24-hour hand follows local time across daylight saving and distinguishes AM from PM', async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2026-03-07T10:08:37-05:00'))
    await page.goto('/#watch=1&caliber=world&zone=tokyo')
    await ready(page)
    const morning = await frame(page)
    await page.clock.setFixedTime(new Date('2026-03-07T22:08:37-05:00'))
    await expect.poll(() => fractionChanged(page, morning)).toBeGreaterThan(0.001)
    await page.clock.setFixedTime(new Date('2026-03-08T10:08:37-04:00'))
    await expect.poll(() => fractionChanged(page, morning)).toBeLessThan(0.00005)
  })
})

test('an animated assembly seats every part, even when the user advances quickly', async ({ page }) => {
  await page.goto('/')
  await ready(page)
  const watch = page.locator('#watch')
  for (const step of ['dial', 'hands', 'metal', 'strap']) {
    await page.locator('#next').click()
    await expect(watch).toHaveAttribute('data-installing', step)
    if (step === 'hands' || step === 'metal') await expect(watch).not.toHaveAttribute('data-installing', step)
  }
  await page.locator('#next').click()
  await expect(watch).not.toHaveAttribute('data-installing')
  await expect(page.locator('#stage')).toHaveText('Edit watch')
})
test('a centered zoom keeps the dial lit between shadow updates', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.goto('/#watch=1&dial=ivory')
  await ready(page)
  const brightness = async () =>
    page.evaluate(
      async (png) => {
        const dial = new Image()
        dial.src = 'data:image/png;base64,' + png
        await dial.decode()
        const ctx = new OffscreenCanvas(240, 240).getContext('2d')
        if (!ctx) throw new Error('Missing dial sample')
        ctx.drawImage(dial, (240 - dial.width) / 2, (240 - dial.height) / 2)
        const { data } = ctx.getImageData(0, 0, 240, 240)
        return data.reduce((sum, channel, index) => (index % 4 === 1 ? sum + channel : sum), 0) / (240 * 240)
      },
      (await frame(page)).toString('base64'),
    )
  const before = await brightness()
  await page.locator('#watch').evaluate((canvas) => {
    for (let i = 0; i < 6; i++) canvas.dispatchEvent(new KeyboardEvent('keydown', { key: '+' }))
  })
  for (let i = 0; i < 6; i++) await waitForRender(page)
  expect(Math.abs((await brightness()) - before)).toBeLessThan(12)
})

test('zooming out reveals the bracelet ends and reset restores the original framing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 34))
  await page.goto('/#watch=1&band=trio')
  await ready(page)
  const initial = await frame(page)
  const watch = page.locator('#watch')
  for (let i = 0; i < 3; i++) await watch.press('-')
  const third = await frame(page)
  await watch.press('-')
  const fourth = await frame(page)
  expect(await changedPixels(page, third, fourth)).toBeGreaterThan(0.05)
  await watch.dispatchEvent('wheel', { deltaY: 2200 })
  const widest = await frame(page)
  expect(await changedPixels(page, fourth, widest)).toBeGreaterThan(0.1)
  await watch.press('-')
  expect(await fractionChanged(page, widest)).toBeLessThan(0.001)
  await menu(page, 'center')
  expect(await fractionChanged(page, initial)).toBeLessThan(0.001)
  await menu(page, 'flip')
  await watch.dispatchEvent('wheel', { deltaY: 2200 })
  const back = await frame(page)
  await watch.dblclick({ position: { x: 698, y: 94 } })
  await expect(watch).toHaveAttribute('data-close', '')
  expect(await fractionChanged(page, back)).toBeGreaterThan(0.55)
  await watch.press('ArrowRight')
  expect(await fractionChanged(page, back)).toBeGreaterThan(0.55)
  await menu(page, 'center')
  await expect(watch).not.toHaveAttribute('data-close')
})

test('luminous hands and plots keep emitting as the studio lamp moves', async ({ page }) => {
  await page.setViewportSize({ width: 1320, height: 830 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 34))
  await page.goto('/#watch=1&caliber=calendar&dial=onyx&indices=diver&hands=sword&pointer=pip&bezel=ceramic')
  await ready(page)
  await background(page, 'night')

  await lightingAngle(page, -130, 'night')
  const left = await frame(page)
  await lightingAngle(page, 130, 'night')
  const right = await frame(page)
  const result = await page.evaluate(
    async (photos) => {
      const read = async (photo: string) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + photo
        await image.decode()
        const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')
        if (!ctx) throw new Error('2D drawing context unavailable')
        ctx.drawImage(image, 0, 0)
        return ctx.getImageData(0, 0, image.width, image.height).data
      }
      const [a, b] = await Promise.all([read(photos.left), read(photos.right)])
      let glowing = 0,
        delta = 0
      for (let i = 0; i < a.length; i += 4) {
        const red = a[i] ?? 0,
          green = a[i + 1] ?? 0
        if (green < 190 || green - red < 98) continue
        glowing++
        delta += Math.abs(green - (b[i + 1] ?? 0))
      }
      return { glowing, change: delta / Math.max(1, glowing) }
    },
    { left: left.toString('base64'), right: right.toString('base64') },
  )
  expect(result.glowing).toBeGreaterThan(1200)
  expect(result.change).toBeLessThan(8)
  await background(page, 'eclipse')
  expect(await fractionChanged(page, right)).toBeGreaterThan(0.25)
})

async function lightingAngle(page: Page, angle: number, surface = 'eclipse') {
  await page.evaluate(
    (view) => {
      localStorage.setItem('caliber.lighting.v1', JSON.stringify(view))
    },
    {
      angle,
      surface,
    },
  )
  await page.reload()
  await ready(page)
}
test('new calibers show only fitted modules, adapt the dial and survive a rapid sequence of edits', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 11, 21, 10, 9, 38))
  await page.goto('/')
  await ready(page)
  const choose = async (key: string) => {
    await (await reveal(page, key)).click()
  }
  await choose('calendar')
  const calendar = await frame(page)
  await choose('lunar')
  expect(await fractionChanged(page, calendar)).toBeGreaterThan(0.08)
  await page.locator('#explode').press('End')
  const separated = await frame(page)
  await choose('micro')
  expect(await fractionChanged(page, separated)).toBeGreaterThan(0.04)
  await expect(page.locator('#explode')).toHaveValue('100')
  await page.locator('#explode').press('Home')
  await choose('world')
  await page.locator('#next').click()
  await expect(page.locator('#categories button:visible')).toHaveText(['Finish', 'Markers', 'Track'])
  await expect(page.locator('[data-category=zone], #zone-options')).toHaveCount(0)
  await choose('diver')
  await page.locator('#next').click()
  await expect(page.locator('[data-category=register]')).toBeHidden()
  await choose('arrow')
  await choose('minutePencil')
  await choose('pip')
  await edit(page, 'metal')
  await choose('broad')
  await choose('ceramic')
  await choose('evergreen')
  await page.locator('#next').click()
  await choose('seven')
  await page.locator('#next').click()
  const daytime = await frame(page)
  await background(page, 'night')
  expect(await fractionChanged(page, daytime)).toBeGreaterThan(0.32)
  const afterDark = await frame(page)
  await page.reload()
  await ready(page)
  expect(await fractionChanged(page, afterDark)).toBeLessThan(0.0001)

  expect(await stored(page)).toMatchObject({ size: 'broad', band: 'seven', insert: 'evergreen' })
  await edit(page, 'caliber')
  await choose('chronograph')
  await expect(page.locator('[data-category=rotor]')).toBeHidden()
  await page.locator('#next').click()

  await page.locator('#menu').click()
  await expect(page.locator('#timer')).toBeVisible()
  await page.keyboard.press('Escape')
})

test('the lower date stays live through refits and the crown changes independently of the case', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.goto(
    '/#watch=1&caliber=calendar&shape=pelagic&bezel=inlet&indices=twinBars&dial=ripple&hands=openwork',
  )
  await ready(page)
  await edit(page, 'dial')
  const side = await frame(page)
  await (await reveal(page, 'dateSix')).click()
  expect(await fractionChanged(page, side)).toBeGreaterThan(0.001)
  const ivory = await frame(page)
  await (await reveal(page, 'tonalSix')).click()
  expect(await fractionChanged(page, ivory)).toBeGreaterThan(0.00015)
  const bottom = await frame(page)
  await page.clock.setFixedTime(new Date(2026, 0, 28, 10, 8, 37))
  await expect.poll(() => fractionChanged(page, bottom)).toBeGreaterThan(0.00002)
  await edit(page, 'metal')
  await expect(page.locator('[data-category=insert]')).toBeVisible()
  await (await reveal(page, 'oceanBlue')).click()
  const deep = await frame(page)
  await (await reveal(page, 'coinGrip')).click()
  expect(await fractionChanged(page, deep)).toBeGreaterThan(0.00005)
  await (await reveal(page, 'pebble')).click()
  await (await reveal(page, 'compact')).click()
  await edit(page, 'caliber')
  await (await reveal(page, 'sweep')).click()
  await edit(page, 'dial')
  await expect(page.locator('[data-category=dateAt]')).toBeHidden()
  await edit(page, 'caliber')
  await (await reveal(page, 'calendar')).click()
  await page.reload()
  await ready(page)
  await edit(page, 'dial')
  await expect(await reveal(page, 'tonalSix')).toHaveAttribute('aria-pressed', 'true')
  expect(await stored(page)).toMatchObject({
    caliber: 'calendar',
    dateAt: 'tonalSix',
    shape: 'pebble',
    size: 'compact',
    crown: 'coinGrip',
    bezel: 'inlet',
    insert: 'oceanBlue',
  })
})

test('ceramic insert samples match their arcs and keep the rotated scale through reload', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.goto('/#watch=1&caliber=world&bezel=ceramic&minute=12')
  await ready(page)
  await edit(page, 'metal')
  await page.locator('[data-category=insert]').click()
  const choices = page.locator('#insert-options button')
  const samples = await choices.evaluateAll((buttons) =>
    buttons.map((button) => getComputedStyle(button, '::before').background),
  )
  expect(new Set(samples).size).toBe(16)
  const black = await frame(page)
  await (await reveal(page, 'blackRuby')).click()
  const quarter = await fractionChanged(page, black)
  expect(quarter).toBeGreaterThan(0.006)
  await (await reveal(page, 'blackBlue')).click()
  const half = await fractionChanged(page, black)
  expect(half).toBeGreaterThan(quarter * 1.4)
  await (await reveal(page, 'alabaster')).click()
  expect(await fractionChanged(page, black)).toBeGreaterThan(half * 1.4)
  await (await reveal(page, 'navyOrange')).click()
  const rotated = await frame(page)
  await page.reload()
  await ready(page)
  expect(await stored(page)).toMatchObject({ insert: 'navyOrange', bezelMinute: 12 })
  await edit(page, 'metal')
  await page.locator('[data-category=insert]').click()
  await expect(page.locator('[data-key=navyOrange]')).toHaveAttribute('aria-pressed', 'true')
  expect(await fractionChanged(page, rotated)).toBeLessThan(0.0001)
})

test('the stopwatch pushers and ceramic ring can be operated on the case without orbiting', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1320, height: 830 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 11, 21, 10, 9, 38))
  await page.goto('/#watch=1&caliber=chronograph&bezel=ceramic&dial=ivory&register=contrast')
  await ready(page)
  const before = await frame(page)
  await page.mouse.click(911, 360)
  await expect(page.locator('#start')).toHaveText('Stop')
  await expect(page.locator('#zero')).toBeDisabled()
  await page.waitForTimeout(650)
  await page.mouse.click(911, 360)
  await expect(page.locator('#start')).toHaveText('Start')
  await page.waitForTimeout(275)
  expect(await fractionChanged(page, before)).toBeGreaterThan(0.001)
  await page.mouse.click(848, 533)
  await page.waitForTimeout(275)
  expect(await fractionChanged(page, before)).toBeLessThan(0.0001)
  await page.mouse.move(726, 151)
  await page.mouse.down()
  await page.mouse.move(878, 300, { steps: 9 })
  await page.mouse.up()

  expect(await stored(page)).toMatchObject({ bezelMinute: 10 })
  await expect(page.locator('#watch')).not.toHaveAttribute('data-orbit', '')
  await page.reload()
  await ready(page)

  expect(await stored(page)).toMatchObject({ bezelMinute: 10 })
})
test('finishing a new watch reveals its back, returns to the dial and allows interruption', async ({
  page,
}) => {
  await page.goto('/')
  await openDesigner(page)

  await expect(page.locator('#watch')).toHaveAttribute('data-side', 'back')
  await expect(page.locator('#watch')).toHaveAttribute('data-side', 'front')
  await page.locator('#watch').press('ArrowRight')
  await expect(page.locator('#watch')).toHaveAttribute('data-orbit', '')

  await menu(page, 'center')
  await expect(page.locator('#watch')).not.toHaveAttribute('data-orbit', '')
})

test('showcase rotates a finished watch until a drag, zoom or pause takes over', async ({ page }) => {
  await page.goto('/#watch=1&caliber=automatic')
  await ready(page)
  const enter = page.getByRole('button', { name: 'Showcase', exact: true })
  const play = page.getByRole('button', { name: 'Play rotation' })
  const pause = page.getByRole('button', { name: 'Pause rotation' })
  const canvas = page.locator('#watch')
  await enter.click()
  await expect(page.locator('header')).toBeHidden()
  await expect(page.locator('#explode')).toBeHidden()
  await expect(pause).toBeVisible()
  const initial = await frame(page)
  await expect.poll(() => fractionChanged(page, initial)).toBeGreaterThan(0.1)
  await dragWatch(page, 70, -15)
  await expect(play).toBeVisible()
  await play.click()
  await expect(pause).toBeVisible()
  await canvas.dispatchEvent('wheel', { deltaY: -65 })
  await expect(play).toBeVisible()
  await canvas.press('Space')
  await pause.click()
  await expect(play).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(enter).toBeFocused()
  await expect(page.locator('#explode')).toBeVisible()
  await edit(page, 'dial')
  await expect(enter).toBeHidden()
})

test('rosettes, new profiles and strap options render with compatible controls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 3, 14, 10, 8, 39))
  await page.goto('/#watch=1&caliber=sweep&bezel=ceramic&minute=18')
  await ready(page)
  const pick = async (key: string) => {
    const option = await reveal(page, key)
    const before = await frame(page)
    await option.click()
    expect(await fractionChanged(page, before), key).toBeGreaterThan(0.00055)
  }
  await edit(page, 'metal')
  await pick('portico')
  await page.locator('[data-category=bezel]').click()
  await expect(page.locator('#bezel-options button:visible')).toHaveCount(5)
  await expect(page.locator('[data-key=satin]')).toHaveAttribute('aria-pressed', 'true')
  await pick('stepped')
  await pick('plaza')
  await pick('shoal')
  await pick('smooth')
  await edit(page, 'dial')
  for (const key of ['pewter', 'fjord', 'enamelBlue', 'verdant', 'nacre', 'smoke', 'modernist', 'pilot'])
    await pick(key)
  await edit(page, 'strap')
  await pick('tide')
  await expect(page.locator('[data-category=seam]')).toBeHidden()
  await pick('terrace')
  await pick('brick')
  await expect(page.locator('[data-category=accent]')).toBeVisible()
  await page.locator('#next').click()

  expect(await stored(page)).toMatchObject({ shape: 'shoal', band: 'brick' })
})

test('the Classic rectangular movement stays fitted from selection through reload', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await ready(page)
  const form = page.locator('[data-key=classicForm]')
  for (const [width, height] of [
    [1024, 668],
    [1280, 800],
    [1920, 1080],
    [2560, 1440],
    [3840, 2160],
  ] as const) {
    await page.setViewportSize({ width, height })
    await expect(form).toBeInViewport({ ratio: 1 })
    expect(await page.locator('#choices').evaluate((row) => row.scrollHeight - row.clientHeight)).toBe(0)
  }
  await page.setViewportSize({ width: 1280, height: 800 })
  await form.click()
  await expect(page.locator('#fit-context')).toHaveText('CB–13 · 27 × 36 mm case')
  await expect(page.locator('[data-fit=classic] small')).toHaveText('27–29 mm')
  await expect(page.locator('[data-fit=petite] small')).toHaveText('20–22 mm')
  await expect(page.locator('[data-category=rotor]')).toBeHidden()
  await page.locator('#explode').press('End')
  await expect(page.locator('#explode')).toHaveValue('100')
  await page.locator('#next').click()
  await expect(page.locator('#explode')).toHaveValue('0')
  await (await reveal(page, 'ivory')).click()
  await page.locator('#next').click()
  await expect(page.locator('[data-category=pointer]')).toBeHidden()
  await expect(page.locator('[data-category=register]')).toBeHidden()
  await (await reveal(page, 'blued')).click()
  await page.locator('#next').click()
  await (await reveal(page, 'stepped')).click()
  await (await reveal(page, 'tallFrame')).click()
  await expect(page.locator('#size-options button:visible')).toHaveText(['27 × 36 mm', '29 × 38 mm'])
  await page.locator('#next').click()
  await (await reveal(page, 'croc')).click()
  await page.locator('#next').click()
  await page.reload()
  await ready(page)
  expect(await stored(page)).toMatchObject({
    stage: 'complete',
    caliber: 'classicForm',
    size: 'tallFrame',
    shape: 'linea',
    bezel: 'stepped',
    dial: 'ivory',
    handMetal: 'blued',
    hide: 'croc',
  })
  await edit(page, 'caliber')
  await expect(form).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#fit-context')).toHaveText('CB–13 · 29 × 38 mm case')
})

test('moonphase ranges keep the finish, render at distinct sizes and restore the chosen case width', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await ready(page)
  const movements = page.locator('#caliber-options button:visible')
  const fit = (name: string) => page.locator('[data-fit=' + name + ']')
  const context = page.locator('#fit-context')
  const previewWidth = async () => {
    const image = await frame(page)
    return page.evaluate(async (png) => {
      const preview = new Image()
      preview.src = 'data:image/png;base64,' + png
      await preview.decode()
      const ctx = new OffscreenCanvas(preview.width, preview.height).getContext('2d')
      if (!ctx) throw new Error('2D canvas unavailable')
      ctx.drawImage(preview, 0, 0)
      const row = ctx.getImageData(0, Math.floor(preview.height / 2), preview.width, 1).data
      const visible = (value: number, i: number) => i % 4 === 2 && value > 40
      return (row.findLastIndex(visible) - row.findIndex(visible)) / 4
    }, image.toString('base64'))
  }
  await expect(movements).toHaveCount(9)
  const classicMovement = await previewWidth()
  await page.locator('[data-key=lunar]').click()
  await page.locator('#next').click()
  await expect(page.locator('#fits')).toBeHidden()
  await expect(context).toHaveText('Classic · 39 mm case')
  const classic = await previewWidth()
  expect(classic).toBeGreaterThan(350)
  await page.locator('#back').click()
  await fit('compact').click()
  await expect(movements).toHaveCount(4)
  await expect(page.locator('[data-key=compactMoon]')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#next').click()
  await expect(context).toHaveText('Compact · 32 mm case')
  await expect(page.locator('#name')).toHaveText('Midnight sunburst')
  const compactRatio = (await previewWidth()) / classic
  expect(compactRatio).toBeGreaterThan(0.83)
  expect(compactRatio).toBeLessThan(0.91)
  await page.locator('#back').click()
  await fit('petite').click()
  await expect(page.locator('[data-key=petiteMoon]')).toHaveAttribute('aria-pressed', 'true')
  const movementRatio = (await previewWidth()) / classicMovement
  expect(movementRatio).toBeGreaterThan(0.68)
  expect(movementRatio).toBeLessThan(0.8)
  await page.locator('#next').click()
  await expect(context).toHaveText('Petite · 24 mm case')
  const petiteRatio = (await previewWidth()) / classic
  expect(petiteRatio).toBeGreaterThan(0.69)
  expect(petiteRatio).toBeLessThan(0.8)
  await page.locator('#back').click()
  await fit('compact').click()
  await page.locator('#next').click()
  await page.locator('#next').click()
  await page.locator('#next').click()
  await (await reveal(page, 'medium')).click()
  await expect(page.locator('#size-options button:visible')).toHaveCount(4)
  await edit(page, 'caliber')
  await fit('petite').click()
  await expect(movements).toHaveCount(6)
  await page.locator('[data-key=formManual]').click()
  await edit(page, 'metal')
  await page.locator('[data-category=shape]').click()
  await expect(page.locator('#shape-options button:visible')).toHaveCount(1)
  await expect(page.locator('[data-key=linea]')).toBeVisible()
  await edit(page, 'caliber')
  await fit('classic').click()
  expect(await stored(page)).toMatchObject({ caliber: 'lunar', size: 'classic', shape: 'round' })
  await fit('compact').click()
  expect(await stored(page)).toMatchObject({ caliber: 'compactMoon', size: 'medium', shape: 'round' })
  await page.reload()
  await ready(page)
  await expect(context).toHaveText('Compact · 34 mm case')
  await edit(page, 'caliber')
  await expect(fit('compact')).toHaveAttribute('aria-pressed', 'true')
})

test('compact and petite movements explode, refit the selected size and keep the correct displays', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await ready(page)
  const pick = async (key: string) => {
    await (await reveal(page, key)).click()
  }
  for (const [model, rotor] of [
    ['compactManual', false],
    ['compactAuto', true],
    ['compactMoon', true],
    ['petiteManual', false],
    ['petiteSeconds', false],
    ['petiteAuto', true],
    ['petiteDate', true],
    ['petiteMoon', true],
    ['formManual', false],
    ['compactDate', true],
  ] as const) {
    await pick(model)
    await expect(page.locator('[data-category=rotor]')).toBeVisible({ visible: rotor })
    const slider = page.locator('#explode')
    await slider.press('End')
    await expect(slider).toHaveValue('100')
    await slider.press('Home')
    expect(await stored(page)).toMatchObject({ caliber: model })
  }
  await page.locator('#next').click()
  await pick('motherPearl')
  await pick('tonalSix')
  await pick('baguette')
  await page.locator('#next').click()
  await pick('feuille')
  await page.locator('#next').click()
  await pick('oval')
  await pick('pave')
  await pick('cabochon')
  await pick('sapphire')
  await pick('medium')
  await expect(page.locator('#size-options button:visible')).toHaveCount(4)
  await expect(page.locator('#name')).toHaveText(/^34 × [\d.]+ mm$/)
  await expect(page.locator('#choices details, #choices canvas, #choices input')).toHaveCount(0)
  await page.locator('#next').click()
  await pick('milanese')
  await page.locator('#next').click()
  await page.reload()
  await ready(page)
  expect(await stored(page)).toMatchObject({
    stage: 'complete',
    caliber: 'compactDate',
    size: 'medium',
    shape: 'oval',
    dateAt: 'tonalSix',
    dial: 'motherPearl',
    indices: 'baguette',
    hands: 'feuille',
    bezel: 'pave',
    gem: 'sapphire',
    band: 'milanese',
  })
  await edit(page, 'caliber')
  await pick('formManual')
  await edit(page, 'hands')
  await expect(page.locator('[data-category=pointer],[data-category=accentHand]')).toHaveCount(2)
  await expect(
    page.locator('[data-category=pointer]:visible,[data-category=accentHand]:visible'),
  ).toHaveCount(0)
  await edit(page, 'metal')
  await pick('smallFrame')
  await expect(page.locator('#size-options button:visible')).toHaveCount(2)
  expect(await stored(page)).toMatchObject({
    caliber: 'formManual',
    shape: 'linea',
    size: 'smallFrame',
    bezel: 'pave',
  })
})

test('petite displays follow the clock and survive case edits, completion and reload', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const clock = async (day: number, second = 36) => {
    await page.clock.setFixedTime(new Date(2026, 0, day, 10, 8, second))
  }
  await clock(12)
  await page.goto('/')
  await ready(page)
  const pick = async (key: string) => {
    await (await reveal(page, key)).click()
  }
  await pick('petiteAuto')
  for (let i = 0; i < 3; i++) await page.locator('#next').click()
  await pick('small')
  await expect(page.locator('#size-options button:visible')).toHaveText(['24 mm', '26 mm'])
  await page.locator('#next').click()
  await pick('rice')
  await page.locator('#next').click()
  for (const caliber of ['petiteAuto', 'petiteDate', 'petiteMoon', 'petiteSeconds'] as const) {
    await clock(12)
    await edit(page, 'caliber')
    await pick(caliber)
    await expect(page.locator('[data-category=rotor]')).toBeVisible({ visible: caliber !== 'petiteSeconds' })
    await edit(page, 'dial')
    await expect(page.locator('[data-category=dateAt]')).toBeVisible({ visible: caliber === 'petiteDate' })
    if (caliber === 'petiteDate') {
      const side = await frame(page)
      await pick('tonalSix')
      expect(await fractionChanged(page, side)).toBeGreaterThan(0.0005)
    }
    await edit(page, 'hands')
    await expect(page.locator('[data-category=register]')).toBeVisible({
      visible: caliber === 'petiteSeconds',
    })
    if (caliber === 'petiteSeconds') await pick('contrast')
    await page.locator('#next').click()
    await page.reload()
    await ready(page)
    expect(await stored(page)).toMatchObject({ caliber, stage: 'complete', size: 'small', band: 'rice' })
    await edit(page, 'dial')
    if (caliber === 'petiteDate')
      await expect(await reveal(page, 'tonalSix')).toHaveAttribute('aria-pressed', 'true')
    const initial = await frame(page)
    if (caliber === 'petiteMoon' || caliber === 'petiteDate') await clock(24)
    else await clock(12, 52)
    await expect.poll(() => fractionChanged(page, initial)).toBeGreaterThan(0.00002)
    await page.locator('#explode').press('End')
    await page.locator('#explode').press('Home')
    await page.locator('#next').click()
  }
})

test('a small phone can fit a petite watch without hiding assembly or explosion controls', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 620 })
  await page.goto('/')
  await ready(page)
  await (await reveal(page, 'petiteManual')).click()
  for (let i = 0; i < 3; i++) await page.locator('#next').click()
  for (const key of ['silkSquare', 'channel', 'emerald', 'small']) {
    const option = await reveal(page, key)
    await option.click()
    await expect(option).toBeInViewport({ ratio: 1 })
  }
  await expect(page.locator('#size-options [aria-pressed=true]')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('slider')).toHaveCount(1)
  await expect(page.locator('#explode')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('#next')).toBeInViewport({ ratio: 1 })
  await page.locator('#next').click()
  for (const key of ['wrap', 'bangle', 'riviere', 'silk']) {
    await (await reveal(page, key)).click()
    if (key === 'bangle') await expect(page.locator('[data-key=bangle]')).toHaveAccessibleName('Open cuff')
    expect(await stored(page)).toMatchObject({ band: key, caliber: 'petiteManual' })
  }
  await page.locator('#next').click()
  await page.locator('#explode').press('End')
  await expect(page.locator('#explode')).toHaveValue('100')
})

test('all options remain within reach on a narrow phone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/#watch=1&caliber=calendar&band=tide')
  await ready(page)
  for (const [step, keys] of [
    ['dial', ['blossom', 'mulberry', 'pilot', 'instrument']],
    ['metal', ['portico', 'delta', 'arcade', 'satin', 'round', 'ceramic', 'blueLagoon', 'jet']],
    ['strap', ['terrace', 'brick', 'reef', 'facet']],
  ] as const) {
    await edit(page, step)
    for (const key of keys) {
      const option = await reveal(page, key)
      await option.scrollIntoViewIfNeeded()
      await expect(option).toBeInViewport({ ratio: 1 })
      const bottom = await page.locator('#choices').evaluate((row) => row.getBoundingClientRect().bottom)
      const top = await page.locator('#next').evaluate((row) => row.getBoundingClientRect().top)
      expect(bottom).toBeLessThanOrEqual(top)
      await option.click()
    }
  }
})

async function touchInput(page: Page) {
  const client = await page.context().newCDPSession(page)
  return (type: 'touchStart' | 'touchMove' | 'touchCancel' | 'touchEnd', ...points: [number, number][]) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ id, x, y })),
    })
}

test.describe('touch studio', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  test('a showcase photo preserves the exploded watch and lighting without the controls', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/#watch=1&caliber=classicForm&dial=ivory')
    await ready(page)
    await background(page, 'linen')
    const slider = page.locator('#explode')
    await slider.press('PageUp')
    await slider.press('PageUp')
    await page.locator('#showcase').tap()
    await expect(page.getByRole('button', { name: 'Play rotation' })).toBeVisible()
    const shutter = page.getByRole('button', { name: 'Save photo' })
    await expect(shutter).toBeInViewport({ ratio: 1 })
    await waitForRender(page)
    const clean = await page.screenshot({ style: '#show-controls { visibility: hidden }' })
    const download = page.waitForEvent('download')
    await shutter.tap()
    const file = await download
    expect(file.suggestedFilename()).toBe('Caliber.png')
    const image = await readFile(await file.path())
    expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1183, 2560])
    expect(await changedPixels(page, clean, image, true)).toBeLessThan(0.035)
    await page.getByRole('button', { name: 'Exit showcase' }).tap()
    await expect(slider).toHaveValue('20')
    await expect(page.locator('body')).toHaveAttribute('data-surface', 'linen')
  })
  test('tapping a lighting choice uncovers the watch on a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto('/')
    await ready(page)
    const group = page.getByRole('group', { name: 'Studio lighting' })
    for (const [name, surface] of [
      ['Light', 'linen'],
      ['Lume', 'night'],
      ['Dark', 'eclipse'],
    ] as const) {
      await page.locator('#menu').tap()
      await expect(group.getByRole('button')).toHaveText(['Dark', 'Light', 'Lume'])
      const choice = group.getByRole('button', { name })
      await expect(choice).toBeInViewport({ ratio: 1 })
      const box = await choice.boundingBox()
      expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44)
      await choice.tap()
      await expect(page.locator('#settings')).toBeHidden()
      await expect(page.locator('#background [aria-pressed=true]')).toHaveText(name)
      await expect(page.locator('body')).toHaveAttribute('data-surface', surface)
    }
    await page.goto('/#watch=1')
    await expect(page.locator('body')).toHaveAttribute('data-stage', 'complete')
    await page.locator('#menu').tap()
    await expect(page.locator('#center')).toBeVisible()
    const ticking = page.getByRole('switch', { name: 'Audio', exact: true })
    await expect(ticking).toBeInViewport({ ratio: 1 })
    await expect(ticking).not.toBeChecked()
    await ticking.tap()
    await expect(ticking).toBeChecked()
    await expect(page.locator('#reset')).toBeInViewport({ ratio: 1 })
  })
  test('the slider and current choices fit at each step without a second toolbar', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await ready(page)
    await expect(
      page.locator(
        '#play,#photo,#details,#save,#assemble,#replay,#signature,#wallpaper,#azimuth,#collection,#share',
      ),
    ).toHaveCount(0)
    const slider = page.getByRole('slider', { name: 'Exploded view' })
    const canvas = page.locator('#watch')
    for (const [index, step] of ['caliber', 'dial', 'hands', 'metal', 'strap', 'complete'].entries()) {
      await expect(page.locator('body')).toHaveAttribute('data-stage', step)
      await expect(slider).toHaveValue('0')
      await expect(slider).toBeInViewport({ ratio: 1 })
      const box = await slider.boundingBox()
      if (!box) throw new Error('Missing slider')
      expect(box.height).toBeGreaterThanOrEqual(44)
      await slider.tap({ position: { x: box.width * 0.72, y: box.height / 2 } })
      expect(Number(await slider.inputValue())).toBeGreaterThan(60)
      await expect(canvas).not.toHaveAttribute('data-orbit', '')
      if (index === 5) break
      const next = page.locator('#next')
      await expect(next).toBeInViewport({ ratio: 1 })
      await expect(page.locator('#choices [role=group]:visible')).toHaveCount(1)
      if (step === 'dial') {
        await page.locator('[data-key=verdant]').tap()
        await expect(page.locator('#name')).toHaveText('Jade rosette')
        expect(Number(await slider.inputValue())).toBeGreaterThan(60)
      }
      await next.tap()
    }
    await page.locator('#stage').tap()
    await page.locator('[data-step=dial]').tap()
    await expect(page.locator('[data-key=verdant]')).toBeInViewport({ ratio: 1 })
    await expect(slider).toHaveValue('0')
    await page.locator('#next').tap()
    await page.reload()
    await ready(page)
    await expect(page.locator('#stage')).toHaveText('Edit watch')
    expect(await stored(page)).toMatchObject({ stage: 'complete', dial: 'verdant' })
    await expect(slider).toHaveValue('0')
  })
  test('small screens and landscape keep controls and gestures independent', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/#watch=1&bezel=ceramic&caliber=chronograph')
    await ready(page)
    for (const [width, height] of [
      [320, 568],
      [568, 320],
      [844, 390],
      [375, 667],
    ] as const) {
      await page.setViewportSize({ width, height })
      for (const part of ['metal', 'hands', 'dial', 'strap', 'caliber']) {
        await edit(page, part)
        await expect(page.locator('#next')).toBeInViewport({ ratio: 1 })
        await expect(page.locator('#explode')).toBeInViewport({ ratio: 1 })
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
        const categories = page.locator('#categories')
        const context = part + ' at ' + String(width)
        expect(
          await categories.evaluate((row) => row.scrollWidth - row.clientWidth),
          context,
        ).toBeLessThanOrEqual(1)
        expect(
          await page
            .locator('#categories button:visible, #choices button:visible')
            .evaluateAll((buttons) =>
              buttons
                .filter((button) => button.clientWidth < 44 || button.clientHeight < 44)
                .map((button) => button.getAttribute('aria-label') ?? button.textContent),
            ),
          context,
        ).toEqual([])
        const dims = await page.locator('#watch').boundingBox()
        expect(dims?.height).toBeGreaterThan(150)
        if (part === 'metal') {
          await page.locator('[data-category=size]').tap()
          await expect(page.locator('#size-options [aria-pressed=true]')).toBeInViewport({ ratio: 1 })
          await expect(page.locator('#choices details, #choices canvas, #choices input')).toHaveCount(0)
          await expect(page.locator('#next')).toBeInViewport({ ratio: 1 })
          await expect(page.locator('#explode')).toBeInViewport({ ratio: 1 })
          expect(
            await page.evaluate(() => document.documentElement.scrollHeight - innerHeight),
            context,
          ).toBe(0)
        }
      }
    }
    const canvas = page.locator('#watch')
    const box = await canvas.boundingBox()
    if (!box) throw new Error('Missing canvas')
    const touch = await touchInput(page)
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await touch('touchStart', [x - 32, y], [x + 32, y])
    await touch('touchMove', [x - 73, y], [x + 73, y])
    await touch('touchEnd')
    await expect(canvas).toHaveAttribute('data-close', '')
    await menu(page, 'center')
    await expect(canvas).not.toHaveAttribute('data-close', '')
  })
  test('the option indicator follows the active row and the selected movement survives rotation', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await ready(page)
    const indicator = () =>
      page.locator('nav').evaluate((nav) => {
        const matrix = new DOMMatrixReadOnly(getComputedStyle(nav, '::before').transform)
        return { left: matrix.e / nav.clientWidth, width: matrix.a }
      })
    const initial = await indicator()
    expect(initial.left).toBe(0)
    expect(initial.width).toBeGreaterThan(0.3)
    expect(initial.width).toBeLessThan(0.6)
    await page.locator('[data-fit=compact]').tap()
    expect((await indicator()).width).toBe(0)
    await page.locator('[data-fit=classic]').tap()
    const last = page.locator('[data-key=classicForm]')
    await last.tap()
    await expect(last).toHaveAttribute('aria-pressed', 'true')
    await page.setViewportSize({ width: 667, height: 375 })
    await expect(last).toBeInViewport({ ratio: 1 })
    await expect.poll(async () => (await indicator()).width).toBeLessThan(initial.width)
    const end = await indicator()
    expect(end.left).toBeGreaterThan(0.5)
    expect(end.left + end.width).toBeCloseTo(1, 2)
    await page.locator('[data-category=screw]').tap()
    expect((await indicator()).width).toBe(0)
  })
  test('extra gemstone and insert controls stay reachable without shrinking the case tabs', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/#watch=1&bezel=ceramic&crown=cabochon')
    await ready(page)
    await edit(page, 'metal')
    const row = page.locator('#categories')
    await expect(row.locator('button:visible')).toHaveCount(8)
    await expect(row).toHaveAttribute('data-after', '')
    const glass = row.locator('[data-category=glass]')
    await glass.tap()
    await expect(row).toHaveAttribute('data-before', '')
    await expect(row).not.toHaveAttribute('data-after', '')
    await expect(glass).toBeInViewport({ ratio: 1 })
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(row).not.toHaveAttribute('data-before', '')
    await expect(glass).toHaveAttribute('aria-pressed', 'true')
    await expect(row.locator('[data-category=metal]')).toBeInViewport({ ratio: 1 })
  })
  test('expanded straps and bracelets fit inside the phone canvas', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/#watch=1&caliber=automatic&strap=saddle&shape=delta')
    await ready(page)
    await page.addStyleTag({ content: '#environment { visibility:hidden }' })
    const watch = page.locator('#watch')
    for (const [width, height, band] of [
      [390, 844, 'leather'],
      [320, 568, 'facet'],
      [375, 667, 'rice'],
      [375, 667, 'taper'],
    ] as const) {
      await page.setViewportSize({ width, height })
      if (band !== 'leather') {
        await edit(page, 'strap')
        await page.locator('[data-key=' + band + ']').tap()
      }
      if (band === 'taper') await page.locator('#next').click()
      await page.locator('#explode').press('End')
      await page.locator('#explode').blur()
      if (band === 'taper') {
        await watch.press('ArrowLeft')
        await watch.press('ArrowLeft')
      }
      await waitForRender(page)
      const shot = await watch.screenshot({ scale: 'css' })
      const extent = await page.evaluate(async (png) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + png
        await image.decode()
        const canvas = new OffscreenCanvas(image.width, image.height)
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Missing canvas')
        ctx.drawImage(image, 0, 0)
        const data = ctx.getImageData(0, 0, image.width, image.height).data
        let left = image.width,
          right = 0,
          top = image.height,
          bottom = 0
        for (let i = 0; i < data.length; i += 4) {
          if ((data[i] ?? 0) < 48) continue
          const x = (i / 4) % image.width
          const y = Math.floor(i / 4 / image.width)
          left = Math.min(left, x)
          right = Math.max(right, x)
          top = Math.min(top, y)
          bottom = Math.max(bottom, y)
        }
        return { left, right, top, bottom: image.height - bottom - 1 }
      }, shot.toString('base64'))
      expect(extent.left, band).toBeGreaterThan(1)
      expect(Math.min(extent.top, extent.bottom), band).toBeGreaterThan(1)
      expect(extent.right, band).toBeLessThan(width - 2)
      expect(extent.right - extent.left, band).toBeGreaterThan(width * 0.7)
      await page.locator('#explode').press('Home')
    }
  })
  test('resting movement pacing and still fingers avoid redundant frames without delaying the next drag', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await ready(page)
    await expect.poll(async () => (await activity(page)).requests).toBeLessThan(35)
    const movement = await activity(page)
    expect(movement.frames).toBeGreaterThan(3)
    expect(movement.requests).toBeLessThanOrEqual(movement.frames + 1)
    await page.locator('#next').tap()
    const touch = await touchInput(page)
    await touch('touchStart', [170, 245])
    await touch('touchMove', [200, 245])
    await expect.poll(async () => (await activity(page)).frames).toBeLessThan(9)
    expect((await activity(page)).frames).toBeGreaterThan(2)
    await touch('touchEnd')
    await page.locator('#explode').press('End')
    await touch('touchStart', [180, 245])
    await touch('touchMove', [205, 245])
    await expect.poll(() => activity(page)).toEqual({ requests: 0, frames: 0 })
    const watch = page.locator('#watch')
    const before = await watch.screenshot({ scale: 'css' })
    await touch('touchMove', [250, 245])
    await waitForRender(page)
    const after = await watch.screenshot({ scale: 'css' })
    await touch('touchEnd')
    expect(await changedPixels(page, before, after)).toBeGreaterThan(0.01)
  })
  test('opposite twists restore the original angle and leave pinch zoom alone', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
    await page.goto('/#watch=1&band=trio')
    await ready(page)
    const watch = page.locator('#watch')
    const touch = await touchInput(page)
    const twist = async (direction: number) => {
      await touch('touchStart', [110, 390], [280, 390])
      for (let i = 1; i <= 6; i++) {
        const x = 85 * Math.cos(i / 16)
        const y = direction * 85 * Math.sin(i / 16)
        await touch('touchMove', [195 - x, 390 - y], [195 + x, 390 + y])
      }
      await touch('touchEnd')
      await waitForRender(page)
      return watch.screenshot({ scale: 'css' })
    }
    const initial = await watch.screenshot({ scale: 'css' })
    expect(await changedPixels(page, initial, await twist(1))).toBeGreaterThan(0.05)
    await expect(watch).toHaveAttribute('data-orbit', '')
    expect(await changedPixels(page, initial, await twist(-1))).toBeLessThan(0.001)
    await touch('touchStart', [140, 390], [250, 390])
    await touch('touchMove', [82, 389], [308, 391])
    await touch('touchEnd')
    await expect(watch).toHaveAttribute('data-close', '')
  })
  test('adding a finger after turning the bezel starts a pinch at the current distance', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/#watch=1&caliber=chronograph&bezel=ceramic&dial=ivory&register=contrast')
    await ready(page)
    const touch = await touchInput(page)
    const watch = page.locator('#watch')
    await touch('touchStart', [196, 251])
    await touch('touchMove', [320, 353])
    await expect.poll(() => stored(page)).toMatchObject({ bezelMinute: 13 })
    await touch('touchStart', [320, 353], [163, 283])
    await touch('touchMove', [323, 354], [163, 283])
    await waitForRender(page)
    await expect(watch).not.toHaveAttribute('data-close', '')
    await touch('touchMove', [346, 335], [58, 301])
    await touch('touchEnd')
    await expect(watch).toHaveAttribute('data-close', '')
    await expect(watch).not.toHaveAttribute('data-orbit', '')
    expect(await stored(page)).toMatchObject({ bezelMinute: 13 })
  })
  test('swiping the choices on a phone leaves the model alone and interrupted touches release the dial', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/#watch=1&caliber=calendar')
    await ready(page)
    await edit(page, 'dial')
    const touch = await touchInput(page)
    const row = page.locator('#dial-options')
    const bounds = await row.boundingBox()
    if (!bounds) throw new Error('Dial options missing')
    const y = bounds.y + bounds.height / 2
    await touch('touchStart', [320, y])
    for (let x = 315; x >= 55; x -= 20) await touch('touchMove', [x, y])
    await touch('touchEnd')
    await expect.poll(() => row.evaluate((element) => element.scrollLeft)).toBeGreaterThan(90)
    await expect
      .poll(() =>
        page
          .locator('nav')
          .evaluate((nav) => new DOMMatrixReadOnly(getComputedStyle(nav, '::before').transform).e),
      )
      .toBeGreaterThan(0)
    await expect(page.locator('#name')).toHaveText('Midnight sunburst')
    const watch = page.locator('#watch')
    await expect(watch).not.toHaveAttribute('data-orbit', '')
    await touch('touchStart', [143, 200])
    await touch('touchCancel')
    await touch('touchStart', [200, 250])
    await touch('touchMove', [266, 270])
    await touch('touchEnd')
    await expect(watch).toHaveAttribute('data-orbit', '')
    await expect(watch).not.toHaveAttribute('data-close', '')
    await expect(page.locator('#explode')).toHaveValue('0')
  })
})
test('a new scrub interrupts closing, and repeated navigation never leaves a strap floating', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 11, 14, 10, 8, 39))
  await page.goto('/#watch=1&band=facet&shape=delta&dial=pacific&caliber=calendar')
  await ready(page)
  const slider = page.locator('#explode')
  const baseline = await frame(page)
  await slider.press('End')
  await edit(page, 'strap')
  await slider.press('Home')
  await page.waitForTimeout(700)
  await expect(page.locator('#stage')).toHaveText('Edit watch')
  expect(await fractionChanged(page, baseline)).toBeLessThan(0.0001)
  await edit(page, 'strap')
  await slider.press('End')
  await page.locator('#next').click()
  await expect(page.locator('#stage')).toHaveText('Edit watch')
  await expect(slider).toHaveValue('0')
  await page.waitForTimeout(850)
  expect(await fractionChanged(page, baseline)).toBeLessThan(0.0001)
})
test('one click on Start over resets the build and preserves lighting and collection records', async ({
  page,
}) => {
  await page.goto('/')
  await ready(page)
  await page.evaluate(() => {
    localStorage.setItem('caliber.collection.v1', '["#watch=1&dial=nacre"]')
  })
  await page.locator('[data-key=calendar]').click()
  await background(page, 'linen')
  await page.locator('#next').click()
  await page.locator('#explode').press('End')
  await page.locator('#menu').click()
  await page.getByRole('button', { name: 'Start over' }).click()
  await expect(page.locator('#settings')).toBeHidden()
  await expect(page.locator('body')).toHaveAttribute('data-stage', 'caliber')
  await expect(page.locator('#explode')).toHaveValue('0')
  expect(await stored(page)).toEqual(original)
  await page.reload()
  await ready(page)
  await expect(page.locator('body')).toHaveAttribute('data-surface', 'linen')
  expect(await stored(page)).toEqual(original)
  expect(await page.evaluate(() => localStorage.getItem('caliber.collection.v1'))).toBe(
    '["#watch=1&dial=nacre"]',
  )
})

test('editing a linked watch leaves a saved build alone and keeps the edits in the link', async ({
  page,
}) => {
  const saved = { ...original, stage: 'complete', dial: 'salmon', metal: 'rose' }
  await page.addInitScript(
    ({ key, build }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(build))
    },
    { key: storageKey, build: saved },
  )
  await page.goto('/#watch=1&dial=onyx&metal=graphite')
  await ready(page)
  await edit(page, 'dial')
  await (await reveal(page, 'forest')).click()
  expect(await stored(page)).toEqual(saved)
  await page.reload()
  await ready(page)
  await edit(page, 'dial')
  await expect(page.locator('[data-key=forest]')).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => {
    location.hash = ''
  })
  await edit(page, 'dial')
  await expect(page.locator('[data-key=salmon]')).toHaveAttribute('aria-pressed', 'true')
  await (await reveal(page, 'ivory')).click()
  expect(await stored(page)).toEqual({ ...saved, dial: 'ivory' })
})

test('a new fitting can be interrupted by a scrub, a new part or navigation', async ({ page }) => {
  await page.goto('/#watch=1&shape=delta&band=facet&caliber=calendar')
  await ready(page)
  const watch = page.locator('#watch')
  await edit(page, 'strap')
  await page.locator('[data-key=trio]').click()
  await expect(watch).toHaveAttribute('data-refitting', 'band')
  await page.locator('[data-key=rice]').click()
  await page.locator('#explode').press('End')
  await expect(watch).not.toHaveAttribute('data-refitting')
  await page.locator('[data-key=facet]').click()
  await expect(watch).not.toHaveAttribute('data-refitting')
  await page.locator('#explode').press('Home')
  await edit(page, 'metal')
  await (await reveal(page, 'ceramic')).click()
  await expect(watch).toHaveAttribute('data-refitting', 'bezel')
  await (await reveal(page, 'box')).click()
  await expect(watch).toHaveAttribute('data-refitting', 'glass')
  await page.locator('#next').click()
  await expect(watch).not.toHaveAttribute('data-refitting')
  await expect(page.locator('#stage')).toHaveText('Edit watch')
  expect(await stored(page)).toMatchObject({ band: 'facet', glass: 'box', bezel: 'ceramic' })
})

async function activity(page: Page) {
  return page.locator('#watch').evaluate(async (canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext('webgl2')
    if (!gl) throw new Error('WebGL unavailable')
    const clear = gl.clear.bind(gl)
    const request = window.requestAnimationFrame.bind(window)
    let requests = 0
    let frames = 0
    window.requestAnimationFrame = (callback) => {
      requests++
      return request(callback)
    }
    gl.clear = (mask) => {
      if (!gl.getParameter(gl.FRAMEBUFFER_BINDING)) frames++
      clear(mask)
    }
    try {
      await new Promise((resolve) => setTimeout(resolve, 880))
      return { frames, requests }
    } finally {
      gl.clear = clear
      window.requestAnimationFrame = request
    }
  })
}

test('a closed case skips concealed parts until rotation or separation exposes them', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.goto('/#watch=1&caliber=calendar&dateAt=dateSix&bezel=ceramic')
  await ready(page)
  const watch = page.locator('#watch')
  const calls = () =>
    watch.evaluate(async (canvas: HTMLCanvasElement) => {
      const gl = canvas.getContext('webgl2')
      if (!gl) throw new Error('WebGL unavailable')
      const draw = gl.drawElements.bind(gl)
      let count = 0
      gl.drawElements = (...args) => {
        count++
        draw(...args)
      }
      try {
        canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
        canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
        await new Promise(requestAnimationFrame)
        return count
      } finally {
        gl.drawElements = draw
      }
    })
  for (let i = 0; i < 5; i++) await watch.press('=')
  const closed = await calls()
  expect(closed).toBeGreaterThan(0)
  const reference = await frame(page)
  const slider = page.locator('#explode')
  await slider.press('ArrowRight')
  expect(await calls()).toBeGreaterThan(1.5 * closed)
  expect(await fractionChanged(page, reference)).toBeLessThan(0.0001)
  await slider.press('Home')
  await menu(page, 'flip')
  await expect(watch).toHaveAttribute('data-side', 'back')
  expect(await calls()).toBeGreaterThan(1.5 * closed)
  await menu(page, 'flip')
  await expect(watch).toHaveAttribute('data-side', 'front')
  expect(await calls()).toBe(closed)
  expect(await fractionChanged(page, reference)).toBeLessThan(0.0001)
})

test('the idle automatic dial follows the beat and an exploded watch stops drawing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#watch=1&caliber=automatic')
  await ready(page)
  const measure = async () => (await activity(page)).frames
  const ticks = await measure()
  expect(ticks).toBeGreaterThan(2)
  expect(ticks).toBeLessThan(9)
  await page.locator('#explode').press('End')
  await waitForRender(page)
  expect(await measure()).toBe(0)
  await page.locator('#explode').press('Home')
  expect(await measure()).toBeGreaterThan(2)
})

test('WebGL recovery restores a partly separated automatic and accepts new input', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#watch=1&caliber=automatic&shape=plaza&dial=drift')
  await ready(page)
  const slider = page.locator('#explode')
  await slider.press('PageUp')
  await slider.press('PageUp')
  const baseline = await frame(page)
  const watch = page.locator('#watch')
  const extension = await watch.evaluateHandle((canvas: HTMLCanvasElement) => {
    const ext = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')
    if (!ext) throw new Error('WebGL context loss extension unavailable')
    return ext
  })
  await extension.evaluate((ext) => {
    ext.loseContext()
  })
  await expect(watch).toHaveAttribute('aria-busy', 'true')
  await expect(page.locator('#loading')).toBeVisible()
  await expect(page.locator('main')).toHaveAttribute('inert', '')
  await extension.evaluate((ext) => {
    ext.restoreContext()
  })
  await ready(page)
  await expect(page.locator('#loading')).toBeHidden()
  await expect(page.locator('#designer')).toBeVisible()
  await expect(slider).toHaveValue('20')
  expect(await fractionChanged(page, baseline)).toBeLessThan(0.0001)
  await slider.press('Home')
  expect(await fractionChanged(page, baseline)).toBeGreaterThan(0.05)
  await extension.dispose()
})

test('the keeper casts a directional shadow across the leather in the buckle close-up', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/#watch=1&stage=strap&strap=saddle&band=leather')
  await ready(page)
  async function contrast() {
    await page.locator('[data-category=buckle]').click()
    await waitForRender(page)
    const patch = await page.screenshot({ clip: { x: 304, y: 534, width: 64, height: 60 } })
    return page.evaluate(async (png) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + png
      await image.decode()
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d')
      if (!context) throw new Error('2D canvas unavailable')
      context.drawImage(image, 0, 0)
      const { data, width } = context.getImageData(0, 0, image.width, image.height)
      function leather(offset: number) {
        let red = 0
        for (let x = 0; x < width; x++) {
          const edge = Math.floor(0.192 * (x - width / 2))
          for (let y = 0; y < 7; y++) red += data[4 * ((y + edge + offset) * width + x)] ?? 0
        }
        return red / (7 * width)
      }
      return leather(40) - leather(8)
    }, patch.toString('base64'))
  }
  expect(await contrast()).toBeGreaterThan(26)
  await lightingAngle(page, 130)
  expect(await contrast()).toBeLessThan(-18)
})

test('the smallest phone fits the matched buckle and all four hardware options', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#watch=1&stage=strap&caliber=petiteManual&size=tiny&band=leather&hide=croc')
  await ready(page)
  await page.locator('[data-category=buckle]').click()
  await expect(page.locator('#name')).toHaveText('Deployant')
  const row = page.locator('#buckle-options')
  await expect(row.locator('button')).toHaveCount(5)
  expect(await row.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await expect(row.locator('[data-key=deployant]')).toBeInViewport({ ratio: 1 })
})

test('buckle choices focus the hardware, persist and return to the same watch view', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 12, 10, 8, 37))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#watch=1&stage=strap&strap=saddle&band=leather')
  await ready(page)
  const before = await frame(page)
  const programs = await trackPrograms(page)
  const tab = page.locator('[data-category=buckle]')
  await tab.click()
  const dress = await frame(page)
  await expect(page.locator('#name')).toHaveText('Dress')
  expect(await changedPixels(page, before, dress)).toBeGreaterThan(0.25)
  let previous = dress
  for (const option of ['heritage', 'sport', 'deployant', 'dress']) {
    await (await reveal(page, option)).click()
    const next = await frame(page)
    expect(await changedPixels(page, previous, next), option).toBeGreaterThan(0.025)
    expect(await stored(page)).toMatchObject({ buckle: option })
    if (option === 'deployant') {
      const canvas = page.locator('#watch')
      await canvas.dispatchEvent('wheel', { deltaY: -12 })
      const zoomChange = await fractionChanged(page, next)
      expect(zoomChange).toBeGreaterThan(0.003)
      expect(zoomChange).toBeLessThan(0.2)
    }
    previous = next
  }
  expect(await changedPixels(page, dress, previous)).toBeLessThan(0.001)
  expect(await programs.evaluate((count) => count.programs)).toBe(0)
  await page.locator('[data-category=band]').click()
  expect(await fractionChanged(page, before)).toBeLessThan(0.001)
  await (await reveal(page, 'trio')).click()
  await expect(tab).toBeHidden()
  await (await reveal(page, 'reef')).click()
  await tab.click()
  await expect(page.locator('[data-key=dress]')).toHaveAttribute('aria-pressed', 'true')
})

test('keyboard navigation stays on a visible control when storage is blocked', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage blocked', 'SecurityError')
      },
    })
  })
  await page.goto('/')
  await ready(page)
  const stage = page.locator('#stage')
  await expect(page.locator('#gesture')).toBeVisible()
  await page.locator('#next').press('Enter')
  await expect(page.locator('#gesture')).toBeHidden()
  await page.locator('#back').press('Enter')
  await expect(stage).toBeFocused()
  await page.locator('#next').focus()
  for (let i = 0; i < 5; i++) await page.keyboard.press('Enter')
  await expect(stage).toHaveAccessibleName('Edit watch')
  await expect(stage).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-step=caliber] small')).toHaveText('CB–01 · Hand-wound')
  await expect(page.locator('#steps small:visible')).toHaveCount(5)
  await expect(page.locator('#steps')).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(stage).toHaveAccessibleName('Movement')
  await expect(stage).toBeFocused()
  await page.getByRole('button', { name: 'Done', exact: true }).press('Enter')
  await expect(stage).toBeFocused()
  await page.reload()
  await ready(page)
  await expect(stage).toHaveAccessibleName('Edit watch')
  await expect(page.locator('#gesture')).toBeHidden()
})
