import { Shape, Vector2, type Group } from 'three'
import { tau } from '../mechanics.ts'
import { component, identify } from './component.ts'
import { disk, ring, extrude, group } from './geometry.ts'
import { silver, gilt, tempered, brass } from './transmission.ts'
import { gearOutline } from './gearing.ts'
import { fastener } from './fastener.ts'

export const dateTooth = [
  [10.93, -0.54],
  [10.93, 0.53],
  [10.15, 0.166],
  [10.15, -0.12],
] as const
const moonOutline = gearOutline(59, 5.646).getPoints()
const dateOutline = dateTooth.map(([x, y]) => new Vector2(x, y))
const radius = 0.082

export function followerRadius(inside: boolean, angle: number) {
  const yaw = inside ? angle - (tau / 31) * Math.round((angle * 31) / tau) : angle
  return contactRadius(inside ? dateOutline : moonOutline, yaw, radius + (inside ? 0.024 : 0.008), inside)
}

export function contactRadius(outline: Vector2[], yaw: number, r: number, inside = false) {
  const sense = inside ? -1 : 1
  let extreme = inside ? -(10.89 - radius - 0.014) : 0
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  let u = 0,
    v = 0
  for (let i = 0; i <= outline.length; i++) {
    const p = outline[i % outline.length]
    if (!p) throw new Error('Missing tooth vertex')
    const x = sense * (p.x * c - p.y * s),
      y = p.y * c + p.x * s
    if (Math.abs(y) < r) extreme = Math.max(extreme, x + Math.sqrt(r * r - y * y))
    if (i && Math.abs(y - v) > 1e-12 && Math.min(y, v) < r && Math.max(y, v) > -r) {
      const slope = (x - u) / (y - v)
      const w = (r * slope) / Math.hypot(1, slope)
      if ((w - y) * (w - v) <= 0)
        extreme = Math.max(extreme, x + (w - y) * slope + Math.sqrt(Math.max(0, r * r - w * w)))
    }
    u = x
    v = y
  }
  return sense * extreme
}

export function detent(posts: Group, controls: Group, bolts: Group, cy: number) {
  const inside = cy === 0
  const theta = inside ? Math.PI / 2 + (8 * tau) / 31 : Math.PI
  const direction = inside ? 1 : -1
  const start = inside ? 7.434 : 8.64
  const height = inside ? 1.578 : 1.396
  const x = start * Math.cos(theta),
    y = cy + start * Math.sin(theta)
  const arbor = component(posts, 'jumper post', x, y)
  ring(arbor, brass, 0.231, 0.103, -0.091, height + 0.08, 0.015, 40)
  ring(arbor, gilt, 0.36, 0.118, height - 0.107, 0.1, 0.014, 44)
  const anchor = component(controls, 'index spring', x, y, height)
  anchor.rotation.z = theta + (inside ? 0 : Math.PI)
  ring(anchor, gilt, 0.252, 0.112, 0, 0.072, 0.012, 48)
  identify(
    fastener(component(controls, 'index spring'), bolts, x, y, height + 0.082, 0.349, true, 0.68),
    'jumper screw',
  )
  const bow = group(anchor)
  const leaf = new Shape()
  leaf.moveTo(0.177, -0.085)
  leaf.bezierCurveTo(1, -0.171, 1.3, -0.94, 3.05, -0.092)
  leaf.lineTo(3.067, 0.079)
  leaf.bezierCurveTo(1.487, -0.756, 1.04, -0.036, 0.177, 0.066)
  leaf.closePath()
  extrude(bow, tempered, leaf, 0.009, 0.049, 0.008, 36)
  const pin = component(anchor, 'index roller')
  disk(pin, silver, radius, 0.012, 0.207, 0.009, 40)
  ring(pin, gilt, 0.137, 0.077, 0.013, 0.062, 0.012, 36)
  let previous = NaN
  return (angle: number) => {
    if (angle === previous) return
    previous = angle
    const reach = followerRadius(inside, angle + (inside ? Math.PI / 2 + Math.PI / 31 : 0) - theta)
    pin.position.x = direction * (reach - start)
    bow.scale.x = pin.position.x / 3.05
  }
}
