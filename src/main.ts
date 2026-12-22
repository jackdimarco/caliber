import { fromHash } from './collection.ts'
import { studioLighting } from './environment.ts'
import samples from './samples.webp'
import { original, restore, storageKey, legacyKey, migrate } from './design.ts'
import { builder } from './builder.ts'
import { studio } from './studio.ts'

function el(selector: string) {
  const element = document.querySelector(selector)
  if (!(element instanceof HTMLElement)) throw new Error('Missing ' + selector)
  return element
}

function load() {
  try {
    const current = localStorage.getItem(storageKey)
    return current === null ? migrate(localStorage.getItem(legacyKey)) : restore(current)
  } catch {
    return { ...original }
  }
}

async function setup() {
  const design = fromHash(location.hash) ?? load()
  const canvas = el('#watch')
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Invalid canvas')
  const header = el('header')
  const main = el('main')
  const watch = studio(canvas, (loading) => {
    if (loading)
      for (const menu of document.querySelectorAll<HTMLElement>(':popover-open')) menu.hidePopover()
    header.inert = main.inert = loading
    document.body.toggleAttribute('data-loading', loading)
  })
  const sound = el('#sound')
  sound.hidden = !watch.sound.available
  sound.onclick = () => {
    void watch.sound.toggle().then((active) => {
      sound.setAttribute('aria-checked', String(active))
    })
  }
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
  window.addEventListener('hashchange', () => {
    build.open(fromHash(location.hash) ?? load())
  })
  const reset = el('#reset')
  const confirm = el('#confirm')
  function confirming(active: boolean) {
    reset.hidden = active
    confirm.hidden = !active
  }
  settings.ontoggle = () => {
    confirming(false)
  }
  reset.onclick = () => {
    confirming(true)
    el('#cancel').focus()
  }
  el('#cancel').onclick = () => {
    confirming(false)
    reset.focus()
  }
  el('#restart').onclick = () => {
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
  watch.start()
}

const sheet = new Image()
sheet.src = samples
const artwork = Promise.allSettled([
  sheet.decode(),
  ...Array.from(document.images, (image) => image.decode()),
])
void Promise.allSettled([document.fonts.load('500 14px Inter'), document.fonts.load('500 14px Cormorant')])
  .then(setup)
  .catch((error: unknown) => {
    console.error(error)
    el('#loading img').hidden = true
    if (!(error instanceof Error && error.message.includes('WebGL')))
      el('#error p').textContent = 'The studio couldn’t start. Please try reloading.'
    el('#watch').setAttribute('aria-busy', 'false')
    el('#error').hidden = false
    el('#retry').onclick = () => {
      location.reload()
    }
  })
