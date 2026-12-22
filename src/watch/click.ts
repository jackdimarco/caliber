import { Shape } from 'three'
import { pivot, tau } from '../mechanics.ts'
import { ratchetRadius } from '../drive.ts'
import { gearOutline } from './gearing.ts'

export const clickAxis = [1.02, 4.53] as const
const tip = [-1.536, 1.562] as const
const slope = 2.7
const pitch = tau / 68
const x = clickAxis[0] - pivot.barrel[0],
  y = clickAxis[1] - pivot.barrel[1]
const profile = gearOutline(68, ratchetRadius)
  .getPoints()
  .filter((p) => p.x > 4.91)
export function clickShape() {
  const body = new Shape()
  body.moveTo(...tip)
  body.lineTo(tip[0] + 0.756, tip[1] + 0.28)
  body.bezierCurveTo(-0.35, 0.862, 0.672, 0.807, 0.546, -0.113)
  body.lineTo(0.248, -0.908)
  body.lineTo(-0.241, -0.873)
  body.bezierCurveTo(-0.449, 0.076, -0.602, 1.013, tip[0] + 0.756, tip[1] - 0.28)
  body.closePath()
  return body
}
export function clickAngle(rotation: number) {
  const phase = rotation % pitch
  function overlap(t: number) {
    const a = Math.cos(t + phase),
      b = Math.sin(t + phase)
    const u = x * Math.cos(t) - y * Math.sin(t) + tip[0]
    const v = y * Math.cos(t) + x * Math.sin(t) + tip[1]
    let lastX = 0,
      lastY = 0,
      maximum = -Infinity
    for (const p of profile) {
      const px = a * p.x - b * p.y - u,
        py = b * p.x + a * p.y - v
      maximum = Math.max(maximum, px - slope * Math.abs(py))
      if (py * lastY < 0 && Math.abs(py - lastY) < 0.5)
        maximum = Math.max(maximum, (lastX * py - px * lastY) / (py - lastY))
      lastX = px
      lastY = py
    }
    return maximum
  }
  let lo = 0,
    hi = 0.32
  for (let i = 0; i < 15; i++) {
    const mid = (lo + hi) / 2
    if (overlap(mid) > -0.009) lo = mid
    else hi = mid
  }
  return -hi
}
