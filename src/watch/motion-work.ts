import { dimensions } from '../sizing.ts'
import { component, identify } from './component.ts'
import { Shape } from 'three'
import type { Group } from 'three'
import { plateDepth, dialHeight, hourHeight, minuteHeight, stemHeight, tau } from '../mechanics.ts'
import type { Motion } from '../mechanics.ts'
import { crownAxis, dog as profile, type windingAngles } from '../drive.ts'
import { disk, extrude, group, lathe, polygon, ring, facets, type Vertex } from './geometry.ts'
import { bore, brass, gear, gilt, satin, silver, tempered } from './transmission.ts'
import type { Layers } from './layers.ts'
import { fastener } from './fastener.ts'
import { crown } from './case.ts'
import { crownStyle, type Design } from '../design.ts'
import type { CaseMaterials } from './surface.ts'

function front(layer: Group) {
  const face = group(layer, 0, 0, -plateDepth)
  face.rotation.y = Math.PI
  return face
}

function motionBridge(layers: Layers) {
  const posts = front(layers.motionPillars)
  const bridge = identify(front(layers.motionBridge), 'minute bridge')
  const bolts = front(layers.motionScrews)
  const outline = new Shape()
  outline.moveTo(2.767, 3.721)
  outline.bezierCurveTo(2.367, 2.659, 3.558, 2.054, 2.962, 0.532)
  outline.bezierCurveTo(2.411, -1.564, 2.959, -1.639, 2.716, -3.562)
  outline.bezierCurveTo(2.518, -4.897, 4.539, -4.815, 4.562, -3.583)
  outline.bezierCurveTo(4.59, -1.918, 5.013, -1.282, 6.276, -0.941)
  outline.bezierCurveTo(7.24, -0.663, 8.51, -0.718, 8.492, 0)
  outline.bezierCurveTo(8.508, 0.859, 7.26, 0.559, 5.88, 0.966)
  outline.bezierCurveTo(4.531, 1.406, 4.477, 2.37, 4.514, 3.638)
  outline.bezierCurveTo(4.499, 4.835, 3.022, 4.803, 2.767, 3.721)
  outline.closePath()
  for (const sign of [-1, 1]) {
    const suffix = sign === 1 ? 'north' : 'south'
    const y = sign * 3.672
    bore(outline, [3.61, y], 0.28)
    identify(ring(posts, satin, 0.518, 0.186, -0.118, 1.124, 0.02, 48), suffix + ' stand').position.set(
      3.61,
      y,
      0,
    )
    identify(fastener(bridge, bolts, 3.61, y, 1.19, 0.657, true, 0.825), suffix + ' screw')
  }
  for (const [id, x, z, inner] of [
    ['minute', 3.6, 0.989, 0.19],
    ['setting', 7.8, 0.429, 0.237],
  ] as const) {
    bore(outline, [x, 0], 0.35)
    const bearing = component(bridge, id + ' cap', x)
    ring(bearing, gilt, 0.351, inner, z, 1.211 - z, 0.02, 56)
    ring(bearing, silver, 0.456, 0.326, 1.193, 0.066, 0.022, 56)
    disk(bearing, tempered, inner + 0.016, 1.185, 0.058, 0.015, 48)
  }
  extrude(bridge, [satin, silver], outline, 1.041, 0.119, 0.03, 32, 3, -0.03)
  const shim = identify(front(layers.washer), 'dial washer')
  ring(shim, gilt, 0.891, 0.672, 0.916, 0.762, 0.047, 80)
  const faces: Vertex[][] = []
  for (let i = 0; i < 80; i++) {
    const point = (j: number, r: number, z: number): Vertex => {
      const a = (tau * j) / 80
      return [r * Math.cos(a), r * Math.sin(a), 1.715 + 0.104 * Math.sin(2 * a) + z]
    }
    const profile = [
      [0.682, 0],
      [1.169, 0],
      [1.169, 0.045],
      [0.682, 0.045],
      [0.682, 0],
    ] as const
    for (const [j, v] of profile.entries()) {
      const next = profile[j + 1]
      if (next)
        faces.push([
          point(i, v[0], v[1]),
          point(i + 1, v[0], v[1]),
          point(i + 1, next[0], next[1]),
          point(i, next[0], next[1]),
        ])
    }
  }
  identify(facets(shim, silver, faces), 'wave spring')
}

export function motionWork(layers: Layers) {
  motionBridge(layers)
  const cannon = identify(front(layers.cannon), 'cannon')
  gear(cannon, satin, 12, 0.9, 0.11, 0.258, 0.173)
  const cannonBase = 0.38
  ring(cannon, silver, 0.401, 0.139, cannonBase, dialHeight + minuteHeight - 0.13 - cannonBase, 0.042)
  const support = front(layers.intermediate)
  const pins = front(layers.settingPosts)
  const idler = component(support, 'minute wheel', 3.6, 0)
  gear(idler, brass, 36, 2.7, 0.123, 0.222, 0.204, 5).rotation.z = Math.PI / 36
  const pinion = component(idler, 'minute pinion')
  gear(pinion, satin, 10, 0.72, 0.405, 0.48, 0.195)
  ring(pinion, silver, 0.335, 0.193, 0.349, 0.059, 0.008, 40)
  identify(disk(pins, silver, 0.18, -0.138, 1.198, 0.03, 40), 'minute post').position.x = 3.6
  ring(pinion, gilt, 0.345, 0.185, 0.884, 0.08, 0.021, 48)
  const hours = identify(front(layers.hourWheel), 'hour wheel')
  gear(hours, brass, 40, 2.88, 0.58, 0.232, 0.464, 6).rotation.z = Math.PI / 40
  const hourBase = 0.83
  ring(hours, silver, 0.657, 0.433, hourBase, dialHeight + hourHeight - 0.095 - hourBase, 0.051)
  ring(hours, gilt, 0.929, 0.638, 0.831, 0.076, 0.026)
  const setter = component(front(layers.settingGear), 'setting wheel', 7.8, 0)
  gear(setter, satin, 20, 1.5, 0.09, 0.301, 0.234)
  ring(setter, silver, 1.117, 0.996, 0.398, 0.041, 0.016)
  identify(disk(pins, gilt, 0.225, -0.135, 0.687, 0.022, 40), 'setting post').position.x = 7.8
  return (time: Motion) => {
    cannon.rotation.z = time.minute
    idler.rotation.z = time.minuteWheel
    hours.rotation.z = time.hour
    setter.rotation.z = time.settingWheel
  }
}

function stemBearings(layers: Layers) {
  const plate = front(layers.plate)
  for (const [name, x, depth, boreRadius, outer] of [
    ['pilot', 9.482, 0.168, 0.181, 0.254],
    ['entry', 15.607, 0.699, 0.394, 0.491],
  ] as const) {
    const axis = group(plate, x, 0, stemHeight)
    axis.rotation.y = Math.PI / 2
    const mount = component(axis, 'mainplate')
    const R = outer + 0.115
    const lug = new Shape()
    lug.absarc(0, 0, R, Math.PI / 2, Math.PI * 1.5, false)
    lug.lineTo(stemHeight + 0.029, -R)
    lug.lineTo(stemHeight + 0.029, R)
    lug.closePath()
    bore(lug, [0, 0], outer + 0.002)
    extrude(mount, [satin, silver], lug, 0.016, depth - 0.032, 0.016, 32, 2, -0.016)
    const bush = component(axis, name + ' bush')
    ring(bush, brass, outer, boreRadius, -0.032, depth + 0.078, 0.009, 64)
    ring(bush, gilt, outer + 0.062, boreRadius, depth + 0.002, 0.051, 0.012, 64)
  }
}

function stemAssembly(layers: Layers, materials: CaseMaterials) {
  stemBearings(layers)
  const root = front(layers.stem)
  const shaft = group(root, 0, 0, stemHeight)
  shaft.rotation.y = Math.PI / 2
  const { fit, hub } = crown(root, materials)
  identify(hub, 'crown')
  const spindle = component(shaft, 'stem')
  lathe(
    spindle,
    silver,
    [
      [0, 8.91],
      [0.133, 8.91],
      [0.16, 8.97],
      [0.16, 9.62],
      [0.17, 9.69],
      [0.17, 11.73],
      [0.236, 11.79],
      [0.236, 14.31],
      [0.38, 14.36],
      [0.38, 14.87],
      [0.232, 14.903],
      [0.232, 15.26],
      [0.38, 15.31],
      [0.38, 15.99],
      [0.33, 16.05],
      [0.33, 16.1],
      [0, 16.1],
    ],
    48,
  )
  const extension = disk(spindle, silver, 0.33, 0, 1, 0.021, 48)
  extension.position.z = 16.07
  const square = (h: number) =>
    polygon([
      [-h, -h],
      [h, -h],
      [h, h],
      [-h, h],
    ])
  extrude(spindle, silver, square(0.159), 9.72, 1.976, 0.01, 12, 2)
  const sliding = component(front(layers.sliding), 'sliding pinion', 0, 0, stemHeight)
  sliding.rotation.y = Math.PI / 2
  const socket = new Shape()
  socket.absarc(0, 0, 0.275, 0, tau, false)
  socket.holes.push(square(0.182))
  extrude(sliding, satin, socket, 10.35, 1.192, 0.006)
  lathe(
    sliding,
    satin,
    [
      [0.267, 10.33],
      [0.59, 10.33],
      [0.652, 10.38],
      [0.652, 10.699],
      [0.286, 10.731],
      [0.286, 11.149],
      [0.528, 11.167],
      [0.528, 11.57],
      [0.267, 11.57],
      [0.267, 10.33],
    ],
    64,
  )
  const pinion = component(front(layers.pinion), 'winding pinion', 0, 0, stemHeight)
  pinion.rotation.y = Math.PI / 2
  const crownX = -crownAxis[0]
  const faceRadius = (2.47 * 16) / 30
  const pinionX = crownX + faceRadius
  const leaves = new Shape()
  for (let i = 0; i < 8; i++) {
    for (const [f, r] of [
      [-0.374, 0.472],
      [-0.221, 0.562],
      [-0.171, 0.648],
      [-0.104, 0.677],
      [0.104, 0.677],
      [0.171, 0.648],
      [0.221, 0.562],
      [0.374, 0.472],
    ] as const) {
      const angle = ((i + f) * tau) / 8
      if (i === 0 && f === -0.374) leaves.moveTo(r * Math.cos(angle), r * Math.sin(angle))
      else leaves.lineTo(r * Math.cos(angle), r * Math.sin(angle))
    }
  }
  leaves.closePath()
  bore(leaves, [0, 0], 0.255)
  extrude(pinion, satin, leaves, pinionX - 0.211, 0.411, 0.01, 12, 2, -0.01)
  ring(pinion, silver, 0.426, 0.256, 11.72, pinionX - 0.211 - 11.72, 0.02, 64)
  for (let i = 0; i < 8; i++) {
    const angle = (tau * i) / 8
    const dog = group(sliding)
    dog.rotation.z = angle
    const opposing = group(pinion)
    opposing.rotation.z = angle
    for (const [tooth, direction, z] of [
      [dog, 1, profile.start],
      [opposing, -1, profile.end],
    ] as const) {
      const point = (r: number, a: number, h: number): Vertex => [
        r * Math.cos(a),
        r * Math.sin(a),
        z + direction * h,
      ]
      const faces: Vertex[][] = []
      const slice = (f: number) => {
        const angle = profile.ramp * (direction === 1 ? f : 1 - f)
        return {
          inner: point(0.32, angle, 0),
          outer: point(0.518, angle, 0),
          low: point(0.32, angle, profile.height * f),
          high: point(0.518, angle, profile.height * f),
        }
      }
      let a = slice(0)
      for (let j = 1; j <= 16; j++) {
        const b = slice(j / 16)
        faces.push([a.low, a.high, b.high, b.low], [a.inner, b.inner, b.outer, a.outer])
        faces.push(j === 1 ? [a.outer, b.outer, b.high] : [a.outer, b.outer, b.high, a.high])
        faces.push(j === 1 ? [a.inner, b.low, b.inner] : [a.inner, a.low, b.low, b.inner])
        a = b
      }
      faces.push([a.low, a.high, a.outer, a.inner])
      facets(tooth, silver, faces)
    }
    extrude(
      dog,
      silver,
      polygon([
        [0.328, -0.049],
        [0.659, -0.111],
        [0.659, 0.111],
        [0.328, 0.049],
      ]),
      10.162,
      0.146,
      0.008,
    )
  }
  const base = front(layers.settingGear)
  const transfer = component(base, 'transfer wheel', crownX, 2.47)
  const face = component(base, 'face wheel', crownX, 0)
  const ratio = 2.47 / 46
  gear(transfer, brass, 30, 30 * ratio, 0.009, 0.04, 0.236, 5)
  ring(transfer, silver, 0.24, 0.221, 1.009 - plateDepth, plateDepth - 0.764, 0.017, 48)
  ring(transfer, gilt, 0.49, 0.221, 0.053, 0.222, 0.025, 48)
  identify(disk(front(layers.settingPosts), silver, 0.158, -0.13, 0.464, 0.019, 40), 'face post').position.x =
    crownX
  gear(face, satin, 16, 16 * ratio, 0.009, 0.071, 0.173)
  ring(face, gilt, 0.376, 0.178, 0.084, 0.172, 0.031, 56)
  ring(face, brass, faceRadius + 0.188, 0.618, 0.085, 0.036, 0.008, 88)
  for (let i = 0; i < 16; i++) {
    const tooth = group(face)
    tooth.rotation.z = (tau * (i + 0.5)) / 16
    extrude(
      tooth,
      satin,
      polygon([
        [1.169, -0.071],
        [1.469, -0.084],
        [1.469, 0.084],
        [1.169, 0.071],
      ]),
      0.127,
      0.108,
      0.007,
    )
  }
  function update(
    angles: ReturnType<typeof windingAngles>,
    cased: boolean,
    withdrawal: number,
    extra: number,
    stroke: number,
    design: Design,
  ) {
    const reach = cased ? 19.34 + extra : 17.59
    const { pitch, depth } = dimensions(design.caliber)
    fit(crownStyle(design), reach + withdrawal, stemHeight, angles.stem, pitch / depth, design.gem)
    spindle.position.z = withdrawal
    extension.scale.z = reach - 16.07
    sliding.rotation.z = spindle.rotation.z = angles.stem
    sliding.position.x = -stroke
    pinion.rotation.z = angles.pinion
    face.rotation.z = (angles.crown * 30) / 16
    transfer.rotation.z = -angles.crown
  }
  return { update, hub }
}

function retainingPlate(layers: Layers) {
  const guard = identify(front(layers.cover), 'setting bridge')
  const bolts = front(layers.coverBolts)
  const plate = new Shape()
  plate.moveTo(7.05, -2.22)
  plate.bezierCurveTo(6.78, -1.32, 7.72, -1.54, 8.4, -1.61)
  plate.bezierCurveTo(9.72, -1.7, 9.48, -0.15, 9.624, 0.436)
  plate.bezierCurveTo(9.88, 1.416, 11.94, 1.134, 12.023, 4.227)
  plate.bezierCurveTo(12.14, 6.746, 14.91, 4.577, 15.251, 1.51)
  plate.bezierCurveTo(15.572, -2.6, 14.39, -6.812, 12.55, -6.9)
  plate.quadraticCurveTo(11.77, -6.57, 11.76, -5.59)
  plate.bezierCurveTo(11.86, -3.86, 10.56, -2.41, 9.35, -3.15)
  plate.quadraticCurveTo(7.81, -4.29, 7.05, -2.22)
  const slot = new Shape()
  slot.moveTo(9.887, -0.73)
  slot.quadraticCurveTo(10.5, -1.94, 12.2, -1.41)
  slot.bezierCurveTo(14.74, -1.35, 15.29, 0.51, 13.87, 0.51)
  slot.lineTo(10.3, 0.38)
  slot.quadraticCurveTo(9.774, 0.31, 9.887, -0.73)
  plate.holes.push(slot)
  for (const [i, [x, y]] of (
    [
      [7.99, -2.37],
      [12.93, 4.737],
      [12.93, -5.69],
    ] as const
  ).entries()) {
    bore(plate, [x, y], 0.247)
    identify(fastener(guard, bolts, x, y, 1.72, 0.595), 'setting bridge screw ' + String(i + 1))
    const base = -0.12
    identify(
      ring(front(layers.settingPosts), satin, 0.394, 0.165, base, 1.561 - base, 0.021, 32),
      'setting pillar ' + String(i + 1),
    ).position.set(x, y, 0)
  }
  extrude(guard, silver, plate, 1.594, 0.088, 0.033, 24)
  extrude(guard, satin, plate, 1.71, 0.01, 0.005, 24)
}

function levers(layers: Layers) {
  const pins = front(layers.settingPosts)
  const yoke = component(front(layers.yoke), 'yoke', 10.44, -3.23, 1.142)
  const fork = new Shape()
  fork.moveTo(-0.54, -0.25)
  fork.bezierCurveTo(-1, 0.66, -0.09, 1.32, -0.104, 2.58)
  fork.lineTo(-0.104, 3.6)
  fork.lineTo(0.098, 3.6)
  fork.bezierCurveTo(0.098, 1.98, 0.11, 1.86, 0.612, 0.94)
  fork.lineTo(1.14, 0.76)
  fork.bezierCurveTo(0.455, -0.79, -0.255, -0.651, -0.54, -0.25)
  bore(fork, [0, 0], 0.26)
  extrude(yoke, satin, fork, 0, 0.098, 0.013, 24, 2, -0.013)
  identify(disk(pins, silver, 0.244, -0.134, 1.468, 0.039, 32), 'yoke post').position.set(10.44, -3.23, 0)
  const lever = component(front(layers.setter), 'setting lever', 14.3, -2.35, 1.292)
  const rocker = polygon([
    [-3.2, -0.496],
    [-1.16, -0.204],
    [-0.29, -0.59],
    [0.79, -0.32],
    [0.84, 2.37],
    [0.51, 2.68],
    [0.172, 2.41],
    [0.092, 0.7],
    [-0.42, 0.44],
    [-2.98, 0.056],
  ])
  bore(rocker, [0, 0], 0.311)
  extrude(lever, satin, rocker, 0, 0.134, 0.018, 24, 2, -0.018)
  identify(disk(pins, silver, 0.287, -0.13, 1.647, 0.048, 48), 'lever post').position.set(14.3, -2.35, 0)
  identify(disk(lever, gilt, 0.142, -0.231, 0.37, 0.019, 32), 'lever pin').position.set(0.511, 2.36, 0)
  identify(disk(lever, silver, 0.139, 0.123, 0.109, 0.016, 32), 'jumper pin').position.set(0.02, -0.532, 0)
  const spring = identify(front(layers.jumper), 'lever spring')
  const blade = new Shape()
  blade.moveTo(8, -2.74)
  blade.bezierCurveTo(9.85, -6.37, 12.49, -4.09, 14.2, -3.84)
  blade.lineTo(14.62, -3.32)
  blade.lineTo(14.263, -3.01)
  blade.lineTo(14.07, -3.36)
  blade.lineTo(13.77, -3.11)
  blade.bezierCurveTo(11.38, -4.84, 10.37, -4.72, 8.47, -2.63)
  blade.closePath()
  extrude(spring, tempered, blade, 1.449, 0.079, 0.013)
  ring(spring, tempered, 0.553, 0.402, 1.45, 0.073, 0.012, 52).position.set(7.99, -2.37, 0)
  const bias = identify(front(layers.yokeSpring), 'yoke spring')
  const bow = new Shape()
  bow.moveTo(12.45, -5.69)
  bow.bezierCurveTo(10.55, -5.97, 7.93, -4.87, 9.03, -3.04)
  bow.quadraticCurveTo(9.32, -2.46, 9.973, -2.378)
  bow.lineTo(10.06, -2.179)
  bow.bezierCurveTo(7.07, -2.54, 8.44, -6.22, 12.565, -5.91)
  bow.closePath()
  extrude(bias, tempered, bow, 1.113, 0.081, 0.012)
  ring(bias, tempered, 0.55, 0.398, 1.111, 0.09, 0.017, 48).position.set(12.93, -5.69, 0)
  lever.rotation.z = -0.113
  return (lift: number) => {
    yoke.rotation.z = -Math.asin((0.497 - lift) / 3.23)
  }
}

export function keyless(layers: Layers, materials: CaseMaterials) {
  const stem = stemAssembly(layers, materials)
  const shift = levers(layers)
  retainingPlate(layers)
  function update(
    angles: ReturnType<typeof windingAngles>,
    cased: boolean,
    withdrawal: number,
    extra: number,
    clearance: boolean,
    design: Design,
  ) {
    const scale = clearance ? 0.323 : 1
    for (const layer of [layers.cover, layers.coverBolts]) {
      for (const part of layer.children) {
        part.scale.z = scale
        part.position.z = -plateDepth - 1.561 * (1 - scale)
      }
    }
    const stroke = Math.max(angles.clutch, 0.2 * Math.min(1, Math.max(0, withdrawal / 0.8)))
    shift(stroke)
    stem.update(angles, cased, withdrawal, extra, stroke, design)
  }
  return { update, hub: stem.hub }
}
