import { Group, OrthographicCamera, Scene, WebGLRenderer } from 'three'
import { options, original } from '../src/design.ts'
import type { Design } from '../src/design.ts'
import { buildCase } from '../src/watch/case.ts'
import { disk, group } from '../src/watch/geometry.ts'
import { fittedHand, handLengths, handWidths } from '../src/watch/hands.ts'
import { buildStrap } from '../src/watch/leather.ts'
import { occlusion } from '../src/watch/occlusion.ts'
import { alloys, caseMaterials, dialMaterials, luminousFill, metal, rig } from '../src/watch/surface.ts'

export function renderSamples() {
  const size = 96
  const sheet = document.createElement('canvas')
  const handStyles = Object.keys(options.hands) as Design['hands'][]
  const count = [options.dial, options.band, options.shape, alloys].reduce(
    (n, options) => n + Object.keys(options).length,
    2 + 2 * handStyles.length,
  )
  const grid = Math.ceil(Math.sqrt(count))
  sheet.width = sheet.height = grid * size
  const ctx = sheet.getContext('2d')
  if (!ctx) throw new Error('Missing drawing context')
  const renderer = new WebGLRenderer({ alpha: true, antialias: true })
  renderer.setSize(size * 3, size * 3)
  const scene = new Scene()
  const root = new Group()
  scene.add(root)
  const face = group(root)
  const hands = group(root)
  const band = group(root)
  const dial = dialMaterials()
  disk(face, dial.main, 18, 0, 0.1)
  const steel = caseMaterials()
  steel.change(original)
  const strap = buildStrap(band, steel)
  const housing = group(root)
  const shell = buildCase(housing, steel)
  housing.visible = false
  const shadow = occlusion(renderer, scene, root, true)
  const positions: Record<string, string> = {}
  let index = 0
  const slot = (key: string) => {
    if (index >= count || key in positions) throw new Error('Invalid sample slot for ' + key)
    const x = index % grid
    const y = Math.floor(index / grid)
    positions[key] = `${String((100 * x) / (grid - 1))}% ${String((100 * y) / (grid - 1))}%`
    index++
    return { left: x * size, top: y * size }
  }
  const swatch = (left: number, top: number, paint: () => void) => {
    const x = left + size / 2,
      y = top + size / 2
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, size / 2 - 1, 0, 2 * Math.PI)
    ctx.clip()
    paint()
    const edge = ctx.createRadialGradient(x, y, size * 0.34, x, y, size * 0.49)
    edge.addColorStop(0, '#0000')
    edge.addColorStop(0.78, '#0002')
    edge.addColorStop(1, '#0004')
    ctx.fillStyle = edge
    ctx.fill()
    ctx.strokeStyle = '#ffffff36'
    ctx.lineWidth = 5
    ctx.stroke()
    ctx.restore()
  }
  const capture = (key: string, width: number, height = width) => {
    const { left, top } = slot(key)
    const lens = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 1, 150)
    lens.position.z = 75
    shadow(true, 0, rig.value.x, { turned: true, moved: true, ticking: false })
    renderer.render(scene, lens)
    const draw = () => {
      ctx.drawImage(renderer.domElement, left, top, size, size)
    }
    if (face.visible) swatch(left, top, draw)
    else draw()
  }
  hands.visible = band.visible = false
  for (const key of Object.keys(options.dial) as Design['dial'][]) {
    dial.change(key, key, 'circle', 1, 'clear')
    capture(key, 33.6)
  }
  face.visible = false
  hands.visible = true
  hands.rotation.z = -0.56
  const lengths = handLengths(original)
  const polish = metal(alloys.steel, 15).mat
  for (const kind of ['hour', 'minute'] as const) {
    const blade = fittedHand(hands, polish, luminousFill, handWidths[kind], 0)
    const length = lengths[kind]
    blade.axis.position.y = (kind === 'hour' ? 1.26 : 1.53) / 2 - length / 2
    for (const key of handStyles) {
      blade.fit(key, length)
      capture(kind === 'hour' ? key : 'minute-' + key, kind === 'hour' ? 12.5 : 15.7)
    }
    blade.axis.visible = false
  }
  hands.visible = false
  band.visible = true
  band.position.y = -31
  band.rotation.x = 0.48
  for (const key of Object.keys(options.band) as Design['band'][]) {
    strap.change({ ...original, band: key, strap: 'chalk', seam: 'cream' })
    capture(key, 20.4, 25.6)
  }
  band.visible = false
  housing.visible = true
  shell.back.visible = false
  housing.rotation.set(-0.208, -0.183, -0.17)
  for (const shape of Object.keys(options.shape) as Design['shape'][]) {
    shell.fit(
      false,
      shape,
      shape === 'round' || shape === 'lyre' || shape === 'shoal' || shape === 'pebble' ? 'smooth' : 'satin',
    )
    capture(shape, 52)
  }
  const finishes = { ...alloys, blued: [0.13, 0.32, 0.64], ink: [0.11, 0.12, 0.148] }
  for (const [key, tint] of Object.entries(finishes)) {
    const { left, top } = slot(key)
    const gradient = ctx.createLinearGradient(left, top, left + size, top + size)
    for (const [stop, brightness, reflection] of [
      [0, 0.42, 0],
      [0.25, 0.83, 0],
      [0.4, 1.03, 0.18],
      [0.64, 0.6, 0],
      [0.87, 0.93, 0.062],
      [1, 0.63, 0],
    ] as const) {
      const rgb = tint.map((channel) => {
        const c = (channel * (1 - reflection) + reflection) * brightness
        return Math.round(255 * (c <= 0.8 ? c : 1 - 0.2 * Math.exp(-5 * (c - 0.8))))
      })
      gradient.addColorStop(stop, 'rgb(' + rgb.join(' ') + ')')
    }
    ctx.fillStyle = gradient
    swatch(left, top, () => {
      ctx.fillRect(left, top, size, size)
    })
  }
  return { image: sheet.toDataURL('image/webp', 0.82), positions }
}
