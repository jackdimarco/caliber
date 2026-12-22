import { spring as mainspring } from '../power.ts'
import { identify } from './component.ts'
import { Mesh, Path, Shape, Vector2 } from 'three'
import type { Group } from 'three'
import { pivot, plateDepth, tau, train } from '../mechanics.ts'
import { extrude, group, lathe, place, polygon, ring, springRibbon } from './geometry.ts'
import { gearOutline } from './gearing.ts'
import { brass, gilt, satin, silver, bore } from './transmission.ts'
import type { Layers } from './layers.ts'

const floor = -plateDepth + 0.35
export const barrelTeeth = floor + 0.52
const mesh = train[0]
const wall = mesh.wheelRadius - 0.64
const { inside, outside, turns, mean } = mainspring
const segments = 1440
const ribbonBase = floor + 0.116
const capSeat = floor + 0.528
export const arborFlat = 0.358

function drumBody(root: Group) {
  const drum = group(root, ...pivot.barrel)
  lathe(
    drum,
    brass,
    [
      [0.421, floor],
      [wall + 0.169, floor],
      [wall + 0.244, floor + 0.047],
      [wall + 0.244, barrelTeeth - 0.006],
      [wall + 0.09, barrelTeeth - 0.006],
      [wall + 0.09, capSeat],
      [wall, capSeat],
      [wall, floor + 0.108],
      [wall - 0.018, floor + 0.09],
      [0.481, floor + 0.09],
      [0.421, floor + 0.062],
      [0.421, floor],
    ],
    192,
  )
  const rim = gearOutline(mesh.wheel, mesh.wheelRadius)
  bore(rim, [0, 0], wall + 0.105)
  extrude(drum, [brass, gilt], rim, barrelTeeth, 0.14, 0.012, 96, 2, -0.012).rotation.z = mesh.wheelPhase
  ring(drum, gilt, wall + 0.232, wall + 0.156, barrelTeeth + 0.151, 0.018, 0.008, 168)
  return drum
}

function cover(root: Group) {
  const lid = group(root, ...pivot.barrel)
  const plate = new Shape()
  const r = wall + 0.062
  const gap = 0.065
  plate.absarc(0, 0, r, gap, tau - gap, false)
  plate.quadraticCurveTo(r - 0.72, 0, r * Math.cos(gap), r * Math.sin(gap))
  bore(plate, [0, 0], 0.555)
  extrude(lid, [brass, gilt], plate, capSeat + 0.011, 0.103, 0.011, 112, 3)
  ring(lid, gilt, 0.997, 0.545, capSeat + 0.124, 0.037, 0.014)
  ring(lid, satin, 0.917, 0.856, capSeat + 0.16, 0.008, 0.003)
  ring(lid, gilt, wall - 0.36, wall - 0.412, capSeat + 0.123, 0.011, 0.004, 192)
  return lid
}

function spindle(root: Group) {
  const arbor = group(root, ...pivot.barrel)
  lathe(
    arbor,
    silver,
    [
      [0, -plateDepth + 0.041],
      [0.119, -plateDepth + 0.041],
      [0.134, -plateDepth + 0.065],
      [0.134, floor - 0.01],
      [0.389, floor - 0.01],
      [0.397, floor + 0.1],
      [0.989, floor + 0.1],
      [1.032, floor + 0.129],
      [1.032, floor + 0.473],
      [0.988, floor + 0.5],
      [0.515, floor + 0.5],
      [0.515, -1.047],
      [0.496, -1.024],
      [0.312, -1.024],
      [0.312, -2.87],
      [0, -2.931],
    ],
    96,
    0.42,
  )
  const h = arborFlat - 0.008
  const boss = polygon([
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
  ])
  bore(boss, [0, 0], 0.32)
  extrude(arbor, silver, boss, -1.016, 0.269, 0.008, 36, 2)
  const hook = polygon([
    [1.005, -0.19],
    [1.113, -0.148],
    [1.143, -0.018],
    [1.038, -0.018],
    [1.012, 0.046],
  ])
  extrude(arbor, satin, hook, ribbonBase + 0.064, 0.239, 0.018, 12, 3)
  return arbor
}

function attachment(root: Group, drum: Group) {
  const tail = group(root, ...pivot.barrel)
  const stud = polygon([
    [outside - 0.033, 0.015],
    [wall - 0.015, 0.015],
    [wall - 0.019, 0.206],
    [outside, 0.118],
  ])
  const anchor = extrude(drum, satin, stud, ribbonBase + 0.031, 0.307, 0.015)
  const shoe = new Shape()
  shoe.absarc(0, 0, wall - 0.009, -2.63, 0.21, false)
  shoe.absarc(0, 0, wall - 0.078, 0.21, -2.63, true)
  shoe.closePath()
  const bridle = extrude(tail, satin, shoe, ribbonBase + 0.029, 0.309, 0.009, 96, 2)
  return { tail, anchor, bridle }
}

export function barrel(layers: Layers) {
  const drum = drumBody(layers.drum)
  const lid = cover(layers.barrelCover)
  const arbor = spindle(layers.arbor)
  const { tail, anchor, bridle } = attachment(layers.spring, drum)
  identify(drum, 'barrel drum')
  identify(lid, 'barrel lid')
  identify(arbor, 'barrel arbor')
  identify(anchor, 'drum hook')
  identify(bridle, 'slipping bridle')
  const strip = springRibbon(segments, mainspring.thickness, mainspring.height, false)
  const spring = place(layers.spring, new Mesh(strip.ribbon, satin), ...pivot.barrel, ribbonBase)
  identify(spring, 'mainspring')
  spring.frustumCulled = false
  let previous = NaN
  let lastGauge = 1
  function update(drumAngle: number, arborAngle: number, automatic: boolean, gauge = 1) {
    drum.rotation.z = lid.rotation.z = drumAngle
    spring.rotation.z = arbor.rotation.z = arborAngle
    anchor.visible = !automatic
    bridle.visible = automatic
    const relative = drumAngle - arborAngle
    const wind = automatic ? Math.min(tau, relative) : relative
    tail.rotation.z = arborAngle + wind
    if (Math.abs(wind - previous) < 1e-5 && gauge === lastGauge) return
    lastGauge = gauge
    previous = wind
    const sweep = turns * tau + wind
    // Keeping the integral of radius over angle constant preserves the strip length to first order.
    const redistribution = (30 / 7) * (mainspring.length / sweep - mean)
    for (let i = 0; i <= segments; i++) {
      const t = i / segments
      const u = t * (1 - t)
      const r = inside + (outside - inside) * t + redistribution * u * (1 + 2 * u)
      const a = sweep * t
      strip.set(i, r, Math.cos(a), Math.sin(a), gauge)
    }
    strip.update()
  }
  update(0, 0, false)
  return { drum, arbor, lid, spring, tail, anchor, bridle, update }
}

export function squareSocket(plate: Shape, angle: number) {
  const h = arborFlat + 0.013
  const center = new Vector2()
  const path = new Path(
    [new Vector2(-h, -h), new Vector2(-h, h), new Vector2(h, h), new Vector2(h, -h)].map((p) =>
      p.rotateAround(center, angle),
    ),
  )
  path.closePath()
  plate.holes.push(path)
}
