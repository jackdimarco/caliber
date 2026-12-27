import { gemstone, settings, settingPath } from './gems.ts'
import { frameWidth, endScale } from '../sizing.ts'
import { fillet, formedMetal } from './edge.ts'
import { specialBezels } from './bezels.ts'
import { castShadows } from './occlusion.ts'
import { softRound } from './soft-round.ts'
import { type BufferGeometry, type Object3D, Group, MathUtils, Mesh, MeshBasicMaterial, Shape } from 'three'
import { plungerFit } from './pushers.ts'
import { tau, backDepth, automaticDepth, dialHeight } from '../mechanics.ts'
import {
  appliedMark,
  disk,
  extrude,
  facets,
  group,
  indexedNormals,
  lathe,
  polygon,
  ring,
} from './geometry.ts'
import { profiles as openings, reach } from './outline.ts'
import { type crownStyle, hasInsert, openingScale, outline, type Outline } from '../design.ts'
import type { Design } from '../design.ts'
import type { Point, Vertex } from './geometry.ts'
import { fastener } from './fastener.ts'
import { bore } from './transmission.ts'
import { glazing } from './glass.ts'
import type { CaseMaterials } from './surface.ts'

type Profile = Design['shape']
type LugProfile = Exclude<Profile, 'pebble'>
export function extension(shape: Profile) {
  return shape === 'tonneau' ? 3 : openings[outline(shape)].rise
}
const shoulders = {
  oval: [11.48, 13.76, 0.32],
  silkSquare: [12.9, 16.72, 0.18],
  linea: [11.78, 15.32, 0.15],
  round: [12.02, 13.82, 0.63],
  lyre: [12.48, 13.64, 0.61],
  pelagic: [12.55, 15.88, 0.72],
  shield: [14.12, 15.44, 0.125],
  shoal: [12.88, 15.24, 0.19],
  cushion: [12.66, 16.6, 0.125],
  octagon: [12.86, 13.18, 0.154],
  tonneau: [12.93, 16.25, 0.182],
  plaza: [12.43, 16.6, 0.125],
  delta: [13.01, 13.74, 0.17],
  arcade: [13.7, 16.5, 0.13],
  atelier: [11.32, 13.17, 0.64],
  portico: [11.94, 14.82, 0.125],
} as const

function galleryLug({ linear, mirror, brushed }: CaseMaterials) {
  const lug = new Group()
  const shoulder = 24.09
  const nose = 26.91
  const tip = 28.08
  const stations = [
    { y: 13.62, scale: 1 },
    ...Array.from({ length: 25 }, (_, i) => ({ y: MathUtils.lerp(shoulder, nose, i / 24), scale: 1 })),
    ...Array.from({ length: 20 }, (_, i) => {
      const angle = ((i + 1) * (Math.PI / 2 - 0.018)) / 20
      return { y: MathUtils.lerp(nose, tip, Math.sin(angle)), scale: Math.cos(angle) }
    }),
  ]
  const arcs = Array.from({ length: 64 }, (_, i) => {
    const a = (tau * i) / 64
    return { x: Math.cos(a), z: -Math.sin(a) }
  })
  const faces = arcs.map((_, i) => (i >= 41 && i < 55 ? 1 : i >= 10 && i < 34 ? 2 : 0))
  const sections = stations.map(({ y, scale }) => {
    const t = MathUtils.clamp((y - shoulder) / (nose - shoulder), 0, 1)
    const outer = 12.82 + 2.08 * (1 - t) ** 1.86
    const inner = 10.04
    const drop = MathUtils.smoothstep(y, shoulder, tip)
    const top = -0.49 - 0.89 * drop
    const base = -3.23 - 1.09 * drop
    const power = 2 + 3.5 * scale
    const section = arcs.map(({ x, z }): Point => {
      const r = scale * (Math.abs(x) ** power + Math.abs(z) ** power) ** (-1 / power)
      return [(inner + outer + (outer - inner) * x * r) / 2, (top + base + (top - base) * z * r) / 2]
    })
    return { section, faces }
  })
  const lift = (i: number, [x, z]: Point): Vertex => {
    const station = stations[i]
    if (!station) throw new RangeError('Missing lug section')
    return [x, station.y, z]
  }
  lug.add(formedMetal(sections, lift, [mirror, linear, brushed], mirror, false))
  const end = sections.at(-1)
  if (end) facets(lug, mirror, [end.section.map((p) => lift(sections.length - 1, p))])
  return lug
}

function standardLug(materials: CaseMaterials, shape: keyof typeof shoulders) {
  const [tip, baseWidth, elevation] = shoulders[shape]
  const lug = new Group()
  const profiles: Point[][] = []
  const count = 40
  for (let j = 0; j <= count; j++) {
    const t = j / count
    const arch = Math.sin(Math.PI * t)
    const twist = shape === 'lyre' || shape === 'pelagic' ? arch : 0
    const integrated = shape === 'delta' || shape === 'octagon' || shape === 'shoal'
    const dress =
      shape === 'linea' || shape === 'oval' || shape === 'round' || shape === 'atelier' || shape === 'portico'
    const relief = dress ? 0.29 : integrated ? -0.38 : 0.1
    const end = Math.max(0, (t - 0.9) / 0.1) ** 2
    const outer =
      tip +
      0.62 * twist +
      (baseWidth - tip) * Math.pow(1 - t, integrated ? 1.1 : 1.85) -
      relief * arch -
      (dress ? 0.285 : 0.126) * end
    const bevel = integrated ? 0.57 + 0.23 * (1 - t) : dress ? 0.225 : 0.38
    const chamfer = bevel + 0.17 * arch + (1.31 - 0.54 * t) * twist
    const inset = outline(shape) === 'circle' ? 0 : (elevation + 0.76) * (1 - t)
    const top =
      elevation -
      inset +
      0.29 * twist -
      0.24 * t -
      (1.06 + elevation) * t ** (dress ? 2.1 : 2.64) -
      0.25 * end
    const base =
      outline(shape) !== 'circle'
        ? -3.234 - 1.346 * t ** 4.3
        : top - 4.34 + 1.24 * t + (0.82 - elevation) * (1 - t)
    const lip = Math.max(10.47, outer - chamfer)
    const high = top - 0.035 - (integrated ? 0.052 : 0.105) * arch
    const low = high - chamfer * (0.71 - 0.31 * twist) - 0.082
    const swell = integrated ? 0.016 : 0.098
    profiles.push([
      [10.21, top - 0.043],
      [(10.21 + lip) * 0.5, top + (dress ? 0.042 : 0.009)],
      [lip, high],
      [outer - 0.076, low + 0.087],
      [outer, low],
      [outer + swell, (low + base) / 2],
      [outer - 0.097 * arch, base + 0.29],
      [outer - 0.27, base],
      [10.18, base],
      [10.04, base + 0.2],
      [10.04, top - 0.24 - 0.08 * arch],
    ])
  }
  const y = (j: number, x: number) => {
    const blend = shape === 'pelagic' ? 0.753 * (x - 10.23) : 0
    const start = shape === 'linea' ? 23.4 : 13.62
    return start + (j / count) * (23.21 + extension(shape) - start) - blend * (1 - j / count)
  }
  const sections = profiles.map((p) => fillet(p, 0.096, true))
  const { linear, mirror, brushed } = materials
  const flank = shape === 'delta' || shape === 'octagon' || shape === 'plaza' ? linear : mirror
  lug.add(
    formedMetal(
      sections,
      (j, [x, z]) => [x, y(j, x), z],
      [linear, linear, mirror, mirror, flank, flank, mirror, brushed, mirror, brushed, mirror],
      mirror,
      false,
    ),
  )
  const end = sections[count]
  if (end) facets(lug, materials.brushed, [end.section.map(([x, z]) => [x, y(count, x), z])])
  return lug
}

export function buildLugs(root: Group, materials: CaseMaterials, shape: LugProfile = 'round') {
  const lug = shape === 'gallery' ? galleryLug(materials) : standardLug(materials, shape)
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      const part = lug.clone()
      part.scale.set(x, y, 1)
      part.name = 'lug'
      root.add(part)
    }
}
function reeded(knob: Group, { mirror, brushed }: CaseMaterials, count: number, depth: number) {
  lathe(
    knob,
    mirror,
    [
      [2.1, 0.36],
      [2.41, 0.438],
      [2.52, 0.535],
      [2.58, 0.688],
      [2.6, 0.77],
      [2.6, 2.21],
      [2.575, 2.333],
      [2.47, 2.485],
      [2.29, 2.596],
      [2.168, 2.626],
      [2.033, 2.626],
      [1.92, 2.54],
      [0, 2.54],
    ],
    128,
    0.64,
  )
  const ribs: Vertex[][] = []
  const facet = depth > 0.25 ? 0.22 : 0.117
  for (let i = 0; i < count; i++) {
    function rib(delta: number, r: number, z: number): Vertex {
      const a = ((i + delta) * tau) / count
      return [r * Math.cos(a), r * Math.sin(a), z]
    }
    const a = rib(-0.47, 2.56, 0.6),
      b = rib(0.47, 2.56, 0.6)
    const c = rib(0.47, 2.56, 2.31),
      d = rib(-0.47, 2.56, 2.31)
    const e = rib(-facet, 2.6 + depth, 0.815),
      f = rib(facet, 2.6 + depth, 0.815)
    const g = rib(facet, 2.6 + depth, 2.113),
      h = rib(-facet, 2.6 + depth, 2.113)
    const p = rib(-facet * 0.72, 2.634 + depth, 1.041),
      q = rib(facet * 0.72, 2.634 + depth, 1.041),
      r = rib(facet * 0.72, 2.634 + depth, 1.92),
      s = rib(-facet * 0.72, 2.634 + depth, 1.92)
    ribs.push(
      [a, b, f, e],
      [a, e, p, s, h, d],
      [b, c, g, r, q, f],
      [d, h, g, c],
      [e, f, q, p],
      [p, q, r, s],
      [s, r, g, h],
    )
  }
  facets(knob, mirror, ribs)
  disk(knob, brushed, 1.89, 2.52, 0.09, 0.06)
  ring(knob, mirror, 1.76, 1.642, 2.586, 0.064, 0.027)
  if (depth > 0.25) ring(knob, mirror, 1.48, 1.36, 2.603, 0.058, 0.025)
  appliedMark(knob, mirror, 0.976, 0.135).position.z = 2.61
}

export function crown(root: Group, mat: CaseMaterials) {
  const bearing = group(root)
  const hub = group(bearing)
  hub.rotation.y = Math.PI / 2
  disk(hub, mat.mirror, 2.04, -0.48, 0.86, 0.12)
  const profiles = {
    fineGrip: group(hub),
    deepGrip: group(hub),
    coinGrip: group(hub),
    cutGrip: group(hub),
    cabochon: group(hub),
  }
  reeded(profiles.fineGrip, mat, 54, 0.16)
  reeded(profiles.deepGrip, mat, 24, 0.34)
  profiles.deepGrip.scale.set(1.15, 1.15, 1.13)
  reeded(profiles.coinGrip, mat, 68, 0.097)
  profiles.coinGrip.scale.set(0.84, 0.84, 0.69)
  const stone = gemstone()
  const dome = profiles.cabochon
  reeded(dome, mat, 48, 0.132)
  dome.scale.set(0.92, 0.92, 0.79)
  ring(dome, mat.mirror, 2.16, 1.578, 2.46, 0.38, 0.1)
  lathe(
    dome,
    stone.mat,
    [
      [1.661, 2.65],
      [1.629, 2.819],
      [1.494, 2.999],
      [1.21, 3.18],
      [0.83, 3.328],
      [0.413, 3.404],
      [0, 3.428],
    ],
    96,
  )
  const cut = profiles.cutGrip
  ring(cut, mat.mirror, 2.364, 1.85, 0.119, 0.394, 0.081)
  const flats = polygon(
    Array.from({ length: 8 }, (_, i): Point => {
      const a = ((i + 0.5) * tau) / 8
      return [2.57 * Math.cos(a), 2.57 * Math.sin(a)]
    }),
  )
  extrude(cut, mat.mirror, flats, 0.53, 1.87, 0.226, 12, 3)
  extrude(cut, mat.linear, flats, 2.626, 0.023, 0.012)
  ring(cut, mat.mirror, 1.87, 1.68, 2.66, 0.065, 0.028)
  appliedMark(cut, mat.mirror, 1.21, 0.124).position.z = 2.659
  let active = profiles.fineGrip
  for (const part of Object.values(profiles)) part.visible = part === active
  function fit(
    style: ReturnType<typeof crownStyle>,
    x: number,
    z: number,
    turn: number,
    axisRatio = 1,
    gem: Design['gem'] = 'diamond',
  ) {
    stone.select(gem)
    bearing.scale.z = axisRatio
    bearing.position.z = z * (1 - axisRatio)
    active.visible = false
    active = profiles[style]
    active.visible = true
    hub.position.set(x, 0, z)
    hub.rotation.z = turn
  }
  return { fit, hub }
}

export function radiusAt(shape: Profile, angle: number) {
  const x = Math.abs(Math.cos(angle)),
    y = Math.abs(Math.sin(angle))
  if (shape === 'round' || shape === 'lyre' || shape === 'pebble' || shape === 'pelagic') return 19.5
  if (shape === 'shoal') {
    const diagonal = (x + y) / 1.494
    return Math.max(19.5, 19.5 * (x ** 16 + y ** 16 + diagonal ** 16) ** (-1 / 16))
  }
  if (shape === 'delta') return 19.5 / Math.max(x, y, 0.82 * x + 0.57 * y, 0.57 * x + 0.82 * y)
  if (shape === 'atelier') return 19.5
  if (shape === 'shield') return Math.min(19.5 / Math.max(x, y), 31.27 / (x + y))
  if (shape === 'octagon') return 19.5 / Math.max(x, y, (x + y) / Math.SQRT2)
  const form = outline(shape)
  if (form !== 'circle') return reach(form, angle, 19.5)
  const power = shape === 'cushion' ? 4.6 : 2.85
  return ((x / 19.5) ** power + (y / (19.5 + extension(shape))) ** power) ** (-1 / power)
}

export function shoulderY(shape: Profile, x: number, delta = 0, transposed = false) {
  let low = 0,
    high = 19.5 + extension(shape) + delta
  for (let i = 0; i < 24; i++) {
    const y = (low + high) / 2
    if (Math.hypot(x, y) < radiusAt(shape, transposed ? Math.atan2(x, y) : Math.atan2(y, x)) + delta) low = y
    else high = y
  }
  return high
}

type Contour = readonly [number, number, number]
function contour(
  root: Group,
  shape: Profile,
  polish: CaseMaterials['mirror'],
  rings: readonly Contour[] | ((angle: number) => readonly Contour[]),
  finishes: readonly CaseMaterials['mirror'][],
  rimDelta?: number,
) {
  const sides = 256
  const sections = Array.from({ length: sides }, (_, i) => {
    const a = (tau * i) / sides
    const excess = radiusAt(shape, a) - 19.5 + (rimDelta ?? 0)
    const inside = rimDelta === undefined ? 0 : reach(outline(shape), a) - 16.96
    const section = typeof rings === 'function' ? rings(a) : rings
    const profile: Point[] = section.map(([r, z, stretch]) => [
      r + stretch * excess + (1 - stretch) * inside,
      z,
    ])
    return fillet(profile, 0.068)
  })
  root.add(
    formedMetal(
      sections,
      (i, [radius, z]) => {
        const angle = (tau * i) / sides
        return [radius * Math.cos(angle), radius * Math.sin(angle), z]
      },
      finishes,
      polish,
      true,
    ),
  )
}
function satinBezel(parent: Group, mat: CaseMaterials, shape: Profile) {
  const edge = group(parent)
  contour(
    edge,
    shape,
    mat.mirror,
    [
      [19.19, 0.19, 0.82],
      [19.09, 0.44, 0.92],
      [19.32, 0.61, 0.95],
      [19.32, 1.02, 0.95],
      [18.77, 1.46, 0.88],
      [18.62, 1.49, 0.87],
      [17.82, 1.73, 0],
      [17.72, 1.64, 0],
      [17.61, 1.66, 0],
      [17.6, 1.83, 0],
      [17.35, 2.09, 0],
      [16.96, 2.1, 0.0],
      [16.96, 1.86, 0.0],
    ],
    [
      mat.mirror,
      mat.mirror,
      mat.linear,
      mat.mirror,
      mat.mirror,
      mat.linear,
      mat.mirror,
      mat.brushed,
      mat.mirror,
      mat.mirror,
      mat.brushed,
      mat.mirror,
    ],
  )
  return edge
}

function groovedEnds(side: readonly Contour[]) {
  const end: Contour[] = [
    [19.35, -0.149, 1],
    [19.36, 0.238, 1],
    [19.314, 1.44, 0.936],
    [19.189, 1.692, 0.884],
    [18.645, 1.788, 0.661],
    [18.531, 1.575, 0.616],
    [18.399, 1.85, 0.566],
    [17.928, 1.913, 0.381],
    [17.797, 1.713, 0.33],
    [17.67, 2.005, 0.28],
    [17.18, 2.097, 0.087],
  ]
  return (angle: number) => {
    const blend = MathUtils.smoothstep(Math.abs(Math.cos(angle)), 0.48, 0.65)
    return side.map((point, i): Contour => {
      const target = end[i]
      if (!target) return point
      return [
        MathUtils.lerp(target[0], point[0], blend),
        MathUtils.lerp(target[1], point[1], blend),
        MathUtils.lerp(target[2], point[2], blend),
      ]
    })
  }
}

function frameRim(
  root: Group,
  mat: CaseMaterials,
  shape: Outline,
  style: Design['bezel'],
  delta: number,
  stone: ReturnType<typeof gemstone>,
) {
  const edge = group(root, 0, 0, -0.16)
  const inlaid = style === 'pave' || style === 'channel'
  const { mirror, brushed, linear } = mat
  const tiers: Contour[] = inlaid
    ? [
        [19.32, 0.95, 0.955],
        [19.29, 1.475, 0.925],
        [19.154, 1.653, 0.906],
        [19.013, 1.686, 0.856],
        [17.416, 1.686, 0.144],
        [17.29, 1.815, 0.113],
        [17.225, 2.038, 0.09],
      ]
    : style === 'stepped'
      ? [
          [19.24, 0.814, 0.94],
          [18.79, 0.814, 0.79],
          [18.79, 1.272, 0.79],
          [18.58, 1.451, 0.68],
          [18.09, 1.451, 0.47],
          [18.09, 1.742, 0.47],
          [17.78, 2.036, 0.32],
        ]
      : [
          [19.31, 1.013, 0.94],
          [19.233, 1.201, 0.91],
          [19.045, 1.435, 0.83],
          [18.856, 1.551, 0.78],
          [17.72, 1.924, 0.32],
          [17.58, 1.938, 0.26],
          [17.46, 2.063, 0.22],
        ]
  const finishes =
    style === 'stepped'
      ? [mirror, brushed, mirror, mirror, brushed, mirror, mirror]
      : [linear, mirror, mirror, mirror, style === 'satin' ? linear : mirror, brushed, mirror]
  const frame: Contour[] = [
    [19.35, -0.149, 1],
    [19.36, 0.238, 1],
    [19.03, 0.405, 0.93],
    [19.32, 0.558, 0.94],
    ...tiers,
    [17.05, 2.118, 0.038],
    [16.96, 2.055, 0],
    [16.96, 1.91, 0],
    [16.62, 1.72, 0],
    [16.62, 0.398, 0],
    [16.57, 0.325, 0],
    [16.57, -0.146, 0],
    [19.35, -0.149, 1],
  ]
  contour(
    edge,
    shape === 'circle' ? 'round' : shape,
    mat.mirror,
    (shape === 'gallery' && !inlaid) || (shape === 'linea' && style === 'stepped')
      ? groovedEnds(frame)
      : frame,
    [
      brushed,
      mirror,
      mirror,
      ...finishes,
      brushed,
      mirror,
      mirror,
      mat.rehaut,
      mat.rehaut,
      mirror,
      mat.rehaut,
      brushed,
    ],
    delta,
  )
  if (inlaid) {
    const row = group(edge, 0, 0, 1.683)
    const channel = style === 'channel'
    const seats = settingPath(shape, delta, channel)
    settings(row, stone.mat, mirror, seats, channel, Math.min(0.58, (seats[0]?.ry ?? 0.7) * 0.81))
  }
  return edge
}

function sportBezel(seat: Group, mat: CaseMaterials) {
  const edge = group(seat)
  const { mirror, linear, brushed } = mat
  contour(
    edge,
    'shoal',
    mat.mirror,
    [
      [19.27, 0.116, 0.9],
      [19.24, 0.432, 0.9],
      [19.44, 0.668, 0.96],
      [19.44, 1.2, 0.96],
      [19.043, 1.642, 0.85],
      [17.42, 1.981, 0.08],
      [17.28, 2.02, 0.05],
      [17.14, 2.119, 0],
      [16.96, 2.119, 0],
      [16.96, 1.895, 0],
    ],
    [brushed, mirror, linear, mirror, linear, mirror, mirror, brushed, mirror],
  )
  edge.visible = false
  return edge
}

function crownGuards(root: Group, mat: CaseMaterials) {
  for (const sign of [-1, 1]) {
    const guard = group(root)
    guard.scale.y = sign
    guard.position.y = sign * 0.33
    const top = polygon([
      [18.96, 3.162],
      [20.923, 3.162],
      [21.091, 3.489],
      [20.79, 4.157],
      [18.91, 5.116],
    ])
    const shoulder = extrude(guard, [mat.linear, mat.mirror], top, -3.018, 2.11, 0.254, 12, 6)
    const pos = shoulder.geometry.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const reach = Math.max(0, pos.getX(i) - 19.24)
      pos.setZ(i, pos.getZ(i) - 0.126 * reach ** 1.68 * Math.min(1, pos.getZ(i) / 2.1))
    }
    shoulder.geometry.computeVertexNormals()
  }
}
function shapedCase(root: Group, mat: CaseMaterials, shape: LugProfile) {
  buildLugs(root, mat, shape)
  if (shape === 'shoal' || shape === 'pelagic') crownGuards(root, mat)
  if (shape === 'arcade') {
    for (const sign of [-1, 1]) {
      const rail = group(root)
      rail.scale.x = sign
      const outline = polygon([
        [17.76, -16.28],
        [18.41, -17.81],
        [18.98, -17.17],
        [19.23, -13.6],
        [19.23, 13.6],
        [18.98, 17.17],
        [18.41, 17.81],
        [17.76, 16.28],
      ])
      extrude(rail, mat.mirror, outline, -0.38, 2.15, 0.182)
      extrude(rail, mat.linear, outline, 1.95, 0.028, 0.02)
    }
  }
  if (shape === 'atelier') {
    contour(
      root,
      shape,
      mat.mirror,
      [
        [17.05, -3.71, 0],
        [18.76, -3.71, 0],
        [19.36, -3.22, 0],
        [19.49, -3.02, 0],
        [19.49, -2.83, 0],
        [19.13, -2.68, 0],
        [19.13, -0.74, 0],
        [19.49, -0.62, 0],
        [19.49, -0.31, 0],
        [19.29, 0.02, 0],
        [18.65, 0.06, 0],
        [17.05, -3.71, 0],
      ],
      [
        mat.brushed,
        mat.mirror,
        mat.mirror,
        mat.brushed,
        mat.mirror,
        mat.linear,
        mat.mirror,
        mat.brushed,
        mat.mirror,
        mat.brushed,
        mat.mirror,
      ],
    )
    return
  }
  if (shape !== 'round' && shape !== 'lyre' && shape !== 'pelagic') {
    const rings = [
      [18.62, -3.71, 0],
      [18.83, -3.45, 1],
      [19.43, -2.98, 1],
      [19.5, -2.59, 1],
      [19.5, -0.82, 1],
      [19.43, -0.46, 1],
      [18.94, 0.16, 1],
      [18.58, 0.232, 1],
      [18.43, 0.01, outline(shape) === 'circle' ? 0 : 1],
      [17.05, -3.71, 0],
      [18.62, -3.71, 0],
    ] as const
    const bulged = shape === 'cushion' || shape === 'tonneau' || shape === 'shoal'
    const flank = bulged || outline(shape) !== 'circle' ? mat.mirror : mat.linear
    const finishes = [
      mat.brushed,
      mat.mirror,
      mat.mirror,
      flank,
      mat.mirror,
      mat.mirror,
      bulged ? mat.brushed : mat.linear,
      mat.linear,
      mat.mirror,
      mat.brushed,
    ]
    contour(root, shape, mat.mirror, rings, finishes, shape === 'linea' ? 0 : undefined)
    if (shape === 'linea')
      contour(
        root,
        shape,
        mat.mirror,
        [
          [17.12, -3.725, 0],
          [17.99, -3.725, 1],
          [18.37, -3.546, 1],
          [18.42, -3.293, 1],
          [17.12, -3.293, 0],
          [17.12, -3.725, 0],
        ],
        [mat.linear, mat.mirror, mat.brushed, mat.brushed, mat.mirror],
      )
    return
  }

  contour(
    root,
    shape,
    mat.mirror,
    [
      [17.05, -3.71, 0],
      [18.62, -3.71, 0],
      [19.34, -3.21, 0],
      [19.43, -2.93, 0],
      [19.5, -2.34, 0],
      [19.5, -1.55, 0],
      [19.476, -0.84, 0],
      [19.43, -0.49, 0],
      [19.34, 0.01, 0],
      [18.3, 0.08, 0],
      [17.05, -3.71, 0],
    ],
    [
      mat.brushed,
      mat.mirror,
      mat.mirror,
      mat.mirror,
      mat.mirror,
      mat.mirror,
      mat.brushed,
      mat.mirror,
      mat.brushed,
      mat.brushed,
    ],
  )
}

function lowerCase(parent: Group, mat: CaseMaterials, depth: number) {
  const skirt = group(parent)
  const base = 1.12 - depth
  lathe(
    skirt,
    mat.mirror,
    [
      [17.05, base],
      [17.66, base],
      [17.81, base + 0.16],
      [17.89, base + 0.31],
    ],
    256,
  )
  lathe(
    skirt,
    mat.brushed,
    [
      [17.89, base + 0.31],
      [18.49, -4.22],
      [18.49, -4.02],
    ],
    256,
  )
  lathe(
    skirt,
    mat.mirror,
    [
      [18.49, -4.02],
      [18.42, -3.93],
      [18.31, -3.89],
      [18.31, -3.69],
      [17.05, -3.69],
      [17.05, base],
    ],
    256,
  )
  return skirt
}

function caseback(parent: Group, mat: CaseMaterials) {
  const back = group(parent, 0, 0, -backDepth)
  back.rotation.y = Math.PI
  lathe(
    back,
    mat.mirror,
    [
      [17.05, -1.13],
      [17.63, -1.13],
      [17.72, -1.024],
      [17.72, -0.815],
      [17.61, -0.553],
      [17.39, -0.196],
      [17.18, -0.01],
      [17.06, -0.01],
      [17.06, -1.13],
    ],
    256,
  )
  const rim = new Shape()
  rim.absarc(0, 0, 17.085, 0, tau, false)
  bore(rim, [0, 0], 15.18)
  for (let i = 0; i < 4; i++) {
    const theta = ((i + 0.5) * tau) / 4
    const x = Math.cos(theta) * 16.25
    const y = Math.sin(theta) * 16.25
    bore(rim, [x, y], 0.744)
    fastener(back, back, x, y, -0.18, 0.813, false, 0.44)
  }
  extrude(back, mat.brushed, rim, -0.15, 0.12, 0.026, 128)
  ring(back, mat.brushed, 17.08, 15.18, -0.6, 0.42, 0.024, 256)
  lathe(
    back,
    mat.mirror,
    [
      [15.32, -0.006],
      [14.94, 0],
      [14.7, -0.14],
      [14.69, -0.39],
      [15.26, -0.39],
    ],
    256,
  )
  return back
}

function housingMesh(o: Object3D): o is Mesh {
  return o instanceof Mesh
}
function caseSizer(root: Group) {
  const branches = root.children.slice()
  const lugs: Object3D[] = []
  const parts = new Map<BufferGeometry, { initial: Float32Array; offset: number }>()
  root.traverse((o) => {
    if (o.name === 'lug') lugs.push(o)
    if (!housingMesh(o) || o.parent?.name === 'lug') return
    const g = o.geometry
    const pos = g.getAttribute('position')
    let outside = false
    for (let i = 0; i < pos.count && !outside; i++) outside = Math.hypot(pos.getX(i), pos.getY(i)) > 17.1
    if (outside) parts.set(g, { initial: new Float32Array(pos.array), offset: 0 })
  })
  return (delta: number, span = 1) => {
    for (const lug of lugs) {
      lug.position.y = delta * lug.scale.y
      lug.scale.x = Math.sign(lug.scale.x) * span
    }
    function resize(part: Object3D) {
      if (!housingMesh(part)) return
      const geo = part.geometry
      const saved = parts.get(geo)
      if (!saved || saved.offset === delta) return
      const { initial } = saved
      saved.offset = delta
      const pos = geo.getAttribute('position')
      for (let i = 0; i < pos.count; i++) {
        const x = initial[3 * i] ?? 0,
          y = initial[3 * i + 1] ?? 0
        const r = Math.hypot(x, y)
        if (r <= 17.1) continue
        const weight = Math.min(1, (r - 17.1) / 2.4)
        const scale = 1 + (delta * weight) / r
        pos.setXY(i, x * scale, y * scale)
      }
      pos.needsUpdate = true
      if (geo.index && geo.groups.length) indexedNormals(geo)
      geo.computeBoundingSphere()
      geo.computeBoundingBox()
    }
    for (const branch of branches) branch.traverseVisible(resize)
  }
}

/** Lowers the underside of the case band and lugs, stretching only their upright walls. */
function bandDepth() {
  const saved = new WeakMap<BufferGeometry, { initial: Float32Array; depth: number }>()
  return (body: Object3D, depth: number) => {
    body.traverse((part) => {
      if (!housingMesh(part)) return
      const geo = part.geometry
      const pos = geo.getAttribute('position')
      let shape = saved.get(geo)
      if (!shape) {
        shape = { initial: Float32Array.from({ length: pos.count }, (_, i) => pos.getZ(i)), depth: 0 }
        saved.set(geo, shape)
      }
      if (shape.depth === depth) return
      shape.depth = depth
      for (const [i, z] of shape.initial.entries())
        pos.setZ(i, z - depth * MathUtils.clamp((-1.1 - z) / 1.2, 0, 1))
      pos.needsUpdate = true
      geo.computeBoundingSphere()
      geo.computeBoundingBox()
    })
  }
}

export function buildCase(root: Group, mat: CaseMaterials) {
  const dark = new MeshBasicMaterial({ color: 0x171820 })
  function createProfile(shape: LugProfile) {
    const body = group(root)
    shapedCase(body, mat, shape)
    castShadows(body)
    return { body, resize: caseSizer(body) }
  }
  const profiles = new Map<LugProfile, ReturnType<typeof createProfile>>()
  let mounted: ReturnType<typeof createProfile> | undefined
  const manualSkirt = lowerCase(root, mat, backDepth)
  const automaticSkirt = lowerCase(root, mat, backDepth + automaticDepth)
  automaticSkirt.visible = false
  const microSkirt = lowerCase(root, mat, backDepth + 1.62)
  microSkirt.visible = false
  const sizeCase = caseSizer(root)
  const deepen = bandDepth()
  const fieldCases = new Map<string, ReturnType<typeof softRound>>()
  let activeField: ReturnType<typeof softRound> | undefined
  const relief = group(root)
  relief.rotation.z = (tau * 5) / 12
  const valve = group(relief, 19.24, 0, -1.824)
  valve.rotation.y = Math.PI / 2
  disk(valve, mat.brushed, 1.731, -0.31, 1.052, 0.091)
  lathe(
    valve,
    mat.mirror,
    [
      [1.71, 0.52],
      [2.06, 0.786],
      [1.72, 2.373],
      [1.564, 2.517],
      [0, 2.517],
    ],
    72,
    0.53,
  )
  const grooves: Vertex[][] = []
  for (let i = 0; i < 32; i++) {
    const point = (d: number, r: number, z: number): Vertex => {
      const a = ((i + d) * tau) / 32
      return [r * Math.cos(a), r * Math.sin(a), z]
    }
    const a = point(-0.452, 2.002, 0.77),
      b = point(0.452, 2.002, 0.77)
    const c = point(0.452, 1.663, 2.42),
      d = point(-0.452, 1.663, 2.42)
    const e = point(0, 2.17, 0.821),
      f = point(0, 1.823, 2.329)
    grooves.push([a, b, e], [a, e, f, d], [b, c, f, e], [d, f, c])
  }
  facets(valve, mat.mirror, grooves)
  disk(valve, mat.linear, 1.349, 2.492, 0.061, 0.022)
  ring(valve, mat.mirror, 0.89, 0.688, 2.55, 0.082, 0.035)
  const rim = group(root)
  const seat = group(rim, 0, 0, -0.16)
  const gasket = lathe(seat, dark, [
    [19.36, 0.05],
    [19.36, 0.27],
    [18.87, 0.42],
    [16.6, 0.05],
  ])
  const smooth = group(seat),
    stepped = group(seat),
    fluted = group(seat)
  const fieldBezel = lathe(
    seat,
    mat.mirror,
    [
      [18.62, 0.146],
      [18.76, 0.229],
      [18.759, 0.338],
      [19.029, 0.412],
      [19.115, 0.49],
      [19.125, 0.568],
      [19.125, 0.889],
      [19.103, 0.953],
      [19.057, 1.002],
      [17.408, 2.004],
      [17.324, 2.046],
      [17.216, 2.055],
      [17.063, 2.055],
      [16.994, 2.023],
      [16.96, 1.967],
      [16.96, 1.868],
    ],
    384,
    0.47,
  )
  lathe(
    smooth,
    mat.mirror,
    [
      [19.49, -0.28],
      [19.39, 0.014],
      [19.2, 0.157],
      [18.77, 0.18],
      [19.27, 0.305],
      [19.365, 0.472],
      [19.397, 0.681],
      [19.35, 0.954],
      [19.212, 1.231],
      [19.018, 1.473],
      [18.764, 1.691],
      [18.475, 1.865],
      [18.161, 1.995],
      [17.857, 2.073],
      [17.539, 2.109],
      [17.184, 2.115],
      [17.067, 2.108],
      [17.017, 2.088],
      [16.96, 2.025],
      [16.96, 1.9],
    ],
    384,
    0.66,
  )
  lathe(
    stepped,
    mat.mirror,
    fillet(
      [
        [19.5, -0.28],
        [19.37, 0.17],
        [19.37, 0.55],
        [19.2, 0.74],
        [18.89, 0.74],
        [18.89, 1.13],
        [18.73, 1.31],
        [18.29, 1.31],
        [18.26, 1.55],
        [18.09, 1.79],
        [17.89, 1.96],
        [17.72, 2.09],
        [16.96, 2.1],
        [16.96, 1.9],
      ],
      0.069,
    ).section,
    320,
    0.74,
  )
  ring(stepped, mat.brushed, 18.72, 18.32, 1.27, 0.053, 0.015, 288)
  lathe(
    fluted,
    mat.mirror,
    [
      [19.49, -0.28],
      [19.39, 0.05],
      [19.33, 0.24],
      [19.33, 0.42],
      [19.17, 0.57],
      [18.91, 0.57],
      [17.53, 1.79],
      [17.51, 1.97],
      [17.32, 2.11],
      [16.96, 2.11],
      [16.96, 1.9],
    ],
    288,
  )
  const cuts: Vertex[][] = []
  for (let i = 0; i < 88; i++) {
    const point = (p: number, r: number, z: number): Vertex => [
      Math.cos(((i + p) * tau) / 88) * r,
      Math.sin(((i + p) * tau) / 88) * r,
      z,
    ]
    const a = point(-0.5, 19.15, 0.53),
      b = point(0.5, 19.15, 0.53),
      c = point(0.5, 17.49, 1.82),
      d = point(-0.5, 17.49, 1.82)
    const e = point(-0.112, 19.32, 0.74),
      f = point(0.112, 19.32, 0.74),
      g = point(0.044, 17.59, 2.011),
      h = point(-0.044, 17.59, 2.011)
    cuts.push([a, b, f, e], [a, e, h, d], [f, b, c, g], [e, f, g, h], [d, h, g, c])
  }
  facets(fluted, mat.mirror, cuts)
  const shoal = sportBezel(seat, mat)
  const satin = group(seat)
  const tops = new Map<Profile, { edge: Group; resize: ReturnType<typeof caseSizer> }>()
  let activeTop: Group | undefined
  satin.visible = false
  const { tone, ...special } = specialBezels(seat, mat)
  const twelve = group(seat)
  lathe(
    twelve,
    mat.mirror,
    [
      [19.39, 0.06],
      [19.39, 0.23],
      [19.24, 0.42],
      [18.58, 0.44],
      [17.19, 1.87],
      [17.17, 2.064],
    ],
    288,
  )
  const planes: Vertex[][] = [],
    chamfers: Vertex[][] = []
  for (let i = 0; i < 12; i++) {
    const corner = (s: number, r: number, z: number): Vertex => [
      r * Math.cos(((i + s) * tau) / 12),
      r * Math.sin(((i + s) * tau) / 12),
      z,
    ]
    const rows = [
      [19.43, 0.415],
      [19.43, 0.938],
      [19.035, 1.394],
      [17.98, 1.95],
      [17.68, 2.066],
    ] as const
    for (const [j, [r, z]] of rows.entries()) {
      const next = rows[j + 1]
      if (!next) continue
      const [u, v] = next
      const target = j % 2 ? chamfers : planes
      target.push([corner(-0.5, r, z), corner(0.5, r, z), corner(0.5, u, v), corner(-0.5, u, v)])
    }
  }
  facets(twelve, mat.mirror, chamfers)
  facets(twelve, mat.linear, planes)
  lathe(
    twelve,
    mat.mirror,
    [
      [17.69, 2.064],
      [17.21, 2.064],
      [17.096, 2.1],
      [16.96, 2.1],
      [16.96, 1.885],
    ],
    288,
  )
  twelve.visible = false
  const bezels = { smooth, stepped, fluted, satin, twelve, ...special }
  stepped.visible = fluted.visible = false
  lathe(
    seat,
    mat.rehaut,
    [
      [16.97, 1.93],
      [16.64, 1.73],
      [16.64, -0.22],
    ],
    256,
  )
  lathe(
    seat,
    mat.rehaut,
    [
      [16.66, 0.47],
      [16.6, 0.37],
      [16.61, 0],
    ],
    256,
  )
  lathe(
    seat,
    dark,
    [
      [17.069, 2.126],
      [16.919, 2.126],
      [16.91, 1.86],
    ],
    256,
  )
  const sizeSeat = caseSizer(seat)
  let pusherRest = 0
  const pushers = [1, -1].map((sign) => {
    const pusher = group(root)
    pusher.rotation.y = Math.PI / 2
    const button = group(pusher)
    disk(button, mat.brushed, 1.244, -1.39, 2.451, 0.128)
    ring(button, mat.mirror, 1.417, 1.054, 0.137, 0.554, 0.107)
    disk(button, mat.mirror, 1.598, 0.907, 0.986, 0.165)
    disk(button, mat.linear, 1.352, 1.87, 0.035, 0.018)
    const plunger = disk(pusher, mat.mirror, plungerFit.radius, 0, 1, 0.012, 36)
    plunger.rotation.y = Math.PI
    pusher.position.y = sign * plungerFit.y
    pusher.position.z = plungerFit.height - dialHeight
    pusher.visible = false
    return { pusher, plunger, button }
  })
  const cover = group(root)
  const back = caseback(cover, mat)
  const crystal = group(rim, 0, 0, -0.16)
  const glass = glazing(crystal, back)
  const stone = gemstone()
  let lastFrame = ''
  let activeFrame: Group | undefined
  return {
    back,
    cover,
    face: glass.face,
    adjustRim(rise: number, lens: number) {
      rim.position.z = rise
      crystal.position.z = lens - 0.16
    },
    pushers: pushers.map((item) => item.button),
    bezel: special.ceramic,
    turn(n: number) {
      special.ceramic.rotation.z = (-tau * n) / 60
    },
    push(stroke: number, hammer: number, withdrawal: number) {
      for (const [index, { pusher }] of pushers.entries()) {
        pusher.position.x =
          pusherRest + withdrawal * 0.61 - (index === 0 ? stroke : hammer) * plungerFit.travel
      }
    },
    fit(
      automatic: boolean,
      shape: Profile = 'round',
      bezel: Design['bezel'] = 'smooth',
      profile: Design['glass'] = 'dome',
      size: Design['size'] = 'classic',
      caliber: Design['caliber'] = 'manual',
      insert: Design['insert'] = 'jet',
      dateAt: Design['dateAt'] = 'dateThree',
      gem: Design['gem'] = 'diamond',
    ) {
      const width = frameWidth(caliber, size)
      const delta = (width - 39) / 2
      const span = endScale(caliber, size, shape)
      // Thicker movements sit in a deeper band, so the back stands about as proud as on a hand-wound case.
      const bandDrop = caliber === 'micro' ? 1.1 : automatic ? 1.6 : 0
      if (mounted) mounted.body.visible = false
      if (activeField) activeField.visible = false
      if (shape === 'pebble') {
        const key = [width, span].join('-')
        activeField = fieldCases.get(key)
        if (!activeField) {
          activeField = softRound(mat, width / 2, span)
          fieldCases.set(key, activeField)
          root.add(activeField)
        }
        activeField.visible = true
        deepen(activeField, bandDrop)
      } else {
        mounted = profiles.get(shape) ?? createProfile(shape)
        profiles.set(shape, mounted)
        mounted.resize(delta, span)
        mounted.body.visible = true
        deepen(mounted.body, bandDrop)
      }
      relief.visible = shape === 'pelagic'
      valve.position.x = 19.24 + delta
      const scale = openingScale(shape, size, caliber, bezel, dateAt)
      const rimDelta = (width / scale - 39) / 2
      seat.scale.set(scale, scale, 1)
      crystal.scale.set(scale, scale, 1)
      tone(insert, rimDelta, bezel, caliber === 'world')
      const micro = caliber === 'micro'
      for (const { pusher, plunger } of pushers) {
        pusher.visible = caliber === 'chronograph'
        pusherRest = shoulderY(shape, Math.abs(pusher.position.y), delta, true)
        pusher.position.x = pusherRest
        plunger.scale.z = pusherRest - plungerFit.x
      }
      const form = outline(shape)
      glass.fit(profile, form)
      stone.select(gem)
      seat.visible = form === 'circle' && bezel !== 'pave' && bezel !== 'channel'
      if (activeFrame) activeFrame.visible = false
      if (!seat.visible) {
        const key = [form, bezel, rimDelta].join('-')
        if (!activeFrame || lastFrame !== key) {
          activeFrame?.removeFromParent()
          activeFrame?.traverse((node) => {
            if (housingMesh(node)) node.geometry.dispose()
          })
          activeFrame = frameRim(rim, mat, form, bezel, rimDelta, stone)
          castShadows(activeFrame)
          lastFrame = key
        }
        activeFrame.scale.set(scale, scale, 1)
        activeFrame.visible = true
      }
      for (const [name, edge] of Object.entries(bezels)) edge.visible = seat.visible && name === bezel
      special.ceramic.visible = seat.visible && hasInsert(bezel)
      shoal.visible = shape === 'shoal' && bezel === 'smooth'
      fieldBezel.visible = shape === 'pebble' && bezel === 'smooth'
      gasket.visible = !fieldBezel.visible
      if (shoal.visible || fieldBezel.visible) smooth.visible = false
      if (satin.visible) {
        let top = tops.get(shape)
        if (!top) {
          const edge = satinBezel(satin, mat, shape)
          castShadows(edge)
          top = { edge, resize: caseSizer(edge) }
          tops.set(shape, top)
        }
        if (activeTop) activeTop.visible = false
        activeTop = top.edge
        activeTop.visible = true
        top.resize(rimDelta)
      }
      manualSkirt.visible = !automatic && !micro
      automaticSkirt.visible = automatic && !micro
      microSkirt.visible = micro
      sizeCase(delta, span)
      if (seat.visible) sizeSeat(rimDelta)
      back.position.z = -backDepth - (micro ? 1.62 : automatic ? automaticDepth : 0)
    },
  }
}
