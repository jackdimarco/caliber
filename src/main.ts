import { fromHash } from './collection.ts'
import { studioLighting } from './environment.ts'
import samples from './samples.webp'
import { original, restore, storageKey, legacyKey, migrate } from './design.ts'
import { builder } from './builder.ts'
import { studio } from './studio.ts'
import { showcase } from './showcase.ts'
import { watchTicking } from './ticking.ts'
import { wordmarkArt } from './wordmark.ts'

function el(selector: string) {
  const element = document.querySelector(selector)
  if (!(element instanceof HTMLElement)) throw new Error('Missing ' + selector)
  return element
}

function load() {
  try {
    const current = localStorage.getItem(storageKey)
    if (current !== null) return restore(current)
    const legacy = localStorage.getItem(legacyKey)
    return legacy === null ? undefined : migrate(legacy)
  } catch {
    return undefined
  }
}

function firstVisit() {
  const hint = el('#gesture')
  hint.hidden = false
  const events = new AbortController()
  function dismiss() {
    hint.hidden = true
    events.abort()
  }
  for (const event of ['pointerdown', 'wheel', 'keydown', 'hashchange'])
    window.addEventListener(event, dismiss, { passive: true, signal: events.signal })
  window.setTimeout(dismiss, 6500)
}

function showError(message: string, retrying = false) {
  el('#loading img').hidden = true
  el('#error p').textContent = message
  el('#error').hidden = false
  if (!retrying) el('#watch').setAttribute('aria-busy', 'false')
}

async function setup() {
  if (!getComputedStyle(document.body).getPropertyValue('--rail'))
    throw new Error('Missing studio stylesheet')
  if (!('showPopover' in HTMLElement.prototype)) {
    showError('Update your browser to use the studio controls.')
    return
  }
  const saved = fromHash(location.hash) ?? load()
  const design = saved ?? { ...original }
  const canvas = el('#watch')
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Invalid canvas')
  const header = el('header')
  const brand = header.querySelector('.brand svg')
  const letters = brand?.querySelector('path')
  if (!brand || !letters) throw new Error('Missing wordmark')
  brand.setAttribute('viewBox', [0, 0, wordmarkArt.width, wordmarkArt.height].join(' '))
  letters.setAttribute('d', wordmarkArt.path)
  const main = el('main')
  const ticking = watchTicking(el('#ticking'))
  let newVisit = !saved
  let recovery = 0
  const watch = studio(canvas, ticking, (loading) => {
    clearTimeout(recovery)
    el('#loading img').hidden = false
    el('#error').hidden = true
    if (loading) {
      for (const menu of document.querySelectorAll<HTMLElement>(':popover-open')) menu.hidePopover()
      recovery = window.setTimeout(() => {
        showError('The graphics connection was interrupted. You can wait or reload.', true)
      }, 8000)
    }
    header.inert = main.inert = loading
    document.body.toggleAttribute('data-loading', loading)
    if (!loading && newVisit) {
      newVisit = false
      firstVisit()
    }
  })
  const settings = el('#settings')
  const lighting = el('#background')
  studioLighting(el('#environment'), lighting, (view) => {
    watch.illuminate(view)
  })
  lighting.onclick = (event) => {
    if (
      event.target instanceof HTMLButtonElement &&
      matchMedia('(max-width: 760px), (pointer: coarse)').matches
    )
      settings.hidePopover()
  }
  const build = builder(design, watch, el)
  const exitShowcase = showcase(watch, el)
  window.addEventListener('hashchange', () => {
    exitShowcase()
    build.open(fromHash(location.hash) ?? load() ?? original)
  })
  el('#reset').onclick = () => {
    settings.hidePopover()
    build.reset()
  }
  el('#flip').onclick = () => {
    settings.hidePopover()
    watch.flip()
  }
  el('#center').onclick = () => {
    settings.hidePopover()
    build.center()
  }
  await Promise.all([artwork, watch.prepare()])
  if (!sheet.naturalWidth) throw new Error('Missing component previews')
  watch.start()
}

const sheet = new Image()
const previews = new Promise<void>((resolve) => {
  sheet.onload = sheet.onerror = () => {
    resolve()
  }
  sheet.src = samples
})
const artwork = Promise.allSettled([
  previews.then(() => sheet.decode()),
  ...Array.from(document.images, (image) => image.decode()),
])
void Promise.allSettled([document.fonts.load('500 14px Inter'), document.fonts.load('500 14px Cormorant')])
  .then(setup)
  .catch((error: unknown) => {
    console.error(error)
    showError(
      error instanceof Error && error.message.includes('WebGL')
        ? 'The watch needs WebGL 2. Check that hardware acceleration is enabled.'
        : 'The studio couldn’t start. Please try reloading.',
    )
  })
