import type { studio } from './studio.ts'

export function showcase(watch: ReturnType<typeof studio>, el: (selector: string) => HTMLElement) {
  const canvas = el('#watch')
  const open = el('#showcase')
  const controls = el('#show-controls')
  const spin = el('#rotation')
  const shutter = el('#shutter')
  const status = el('#photo-status')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let hideTimer = 0
  let statusTimer = 0
  const rotation = {
    playing: false,
    pause() {
      if (rotation.playing) play(false)
    },
  }

  function wake() {
    if (controls.hidden) return
    controls.removeAttribute('data-quiet')
    clearTimeout(hideTimer)
    hideTimer = window.setTimeout(() => {
      controls.setAttribute('data-quiet', '')
    }, 3000)
  }

  function play(playing: boolean) {
    rotation.playing = playing
    spin.toggleAttribute('data-playing', playing)
    spin.ariaLabel = spin.title = playing ? 'Pause rotation' : 'Play rotation'
    watch.showcase(rotation)
    wake()
  }

  function exit() {
    if (controls.hidden) return
    clearTimeout(hideTimer)
    clearTimeout(statusTimer)
    controls.hidden = true
    status.textContent = ''
    document.body.removeAttribute('data-showcase')
    watch.showcase(undefined)
    open.focus({ preventScroll: true })
  }

  async function save() {
    if (shutter.hasAttribute('aria-busy')) return
    clearTimeout(statusTimer)
    shutter.setAttribute('aria-busy', 'true')
    status.textContent = 'Preparing photo…'
    try {
      const file = await watch.photograph()
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = 'Caliber.png'
      link.click()
      window.setTimeout(() => {
        URL.revokeObjectURL(link.href)
      }, 30000)
      status.textContent = 'Photo ready'
    } catch {
      status.textContent = 'Couldn’t save the photo. Try again.'
    } finally {
      shutter.removeAttribute('aria-busy')
      if (controls.hidden) status.textContent = ''
      else {
        wake()
        statusTimer = window.setTimeout(() => {
          status.textContent = ''
        }, 2300)
      }
    }
  }

  open.onclick = () => {
    document.body.setAttribute('data-showcase', '')
    controls.hidden = false
    play(!reduced.matches)
    canvas.focus({ preventScroll: true })
  }
  spin.onclick = () => {
    play(!rotation.playing)
  }
  shutter.onclick = () => {
    void save()
  }
  el('#leave-showcase').onclick = exit
  reduced.addEventListener('change', () => {
    if (reduced.matches && !controls.hidden) rotation.pause()
  })
  for (const event of ['pointerdown', 'pointermove', 'wheel', 'focusin'])
    el('#studio').addEventListener(event, wake, { passive: true })
  window.addEventListener('keydown', (event) => {
    if (controls.hidden) return
    wake()
    if (event.key === 'Escape') exit()
    if (event.key === ' ' && event.target === canvas) {
      event.preventDefault()
      if (!event.repeat) play(!rotation.playing)
    }
  })
  return exit
}
