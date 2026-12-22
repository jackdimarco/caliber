import { Path, Shape } from 'three'
import { tau } from '../mechanics.ts'
import { escapeTeeth, lockingRadius } from '../escapement.ts'

export function gearOutline(teeth: number, radius: number) {
  const module = (2 * radius) / teeth
  const flank = [-1.14, -1.06, -0.77, -0.4, -0.105, 0, 0.12, 0.43, 0.76, 0.908, 0.94].map(
    (height): [number, number] => {
      const r = radius + height * module
      const roll = (height < 0 ? -2 : 2) * module
      const angle = Math.acos(1 - (r * r - radius * radius) / (2 * roll * (radius + roll)))
      const deviation =
        (roll * angle) / radius - Math.atan2(roll * Math.sin(angle), radius + roll - roll * Math.cos(angle))
      const finish = height === 0.94 ? 0.063 : height === -1.14 ? -0.065 : 0
      return [((((Math.PI / 4 - 0.026 - finish) * module) / radius - deviation) * teeth) / tau, r]
    },
  )
  return repeatTeeth(teeth, [...flank.map(([a, r]): [number, number] => [-a, r]), ...flank.reverse()])
}

export function escapeOutline() {
  return repeatTeeth(escapeTeeth, [
    [-0.026, 2.064],
    [0.025, 2.11],
    [0.115, 2.45],
    [0.15, 2.637],
    [0.067, 2.821],
    [0, lockingRadius],
    [0.066, 2.869],
    [0.211, 2.657],
    [0.225, 2.63],
    [0.233, 2.38],
    [0.31, 2.18],
    [0.38, 2.085],
    [0.44, 2.064],
  ])
}

function repeatTeeth(teeth: number, profile: [number, number][]) {
  const path = new Shape()
  let first = true
  for (let i = 0; i < teeth; i++) {
    for (const [offset, r] of profile) {
      const a = (tau * (i + offset)) / teeth
      const x = r * Math.cos(a),
        y = r * Math.sin(a)
      if (first) path.moveTo(x, y)
      else path.lineTo(x, y)
      first = false
    }
  }
  path.closePath()
  return path
}

export function openwork(shape: Shape, spokes: number, radius: number, hub: number, width: number) {
  for (let i = 0; i < spokes; i++) {
    const start = (tau * i) / spokes
    const end = (tau * (i + 1)) / spokes
    const cut = new Path()
    cut.absarc(0, 0, radius, start + width / radius, end - width / radius, false)
    cut.absarc(0, 0, hub, end - width / hub, start + width / hub, true)
    cut.closePath()
    shape.holes.push(cut)
  }
}
