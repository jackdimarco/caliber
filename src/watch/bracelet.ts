import {
  BufferAttribute,
  type BufferGeometry,
  Group,
  Mesh,
  ShapeUtils,
  CatmullRomCurve3,
  CubicBezierCurve,
  Vector2,
  TubeGeometry,
  Vector3,
} from 'three'
import { fittedLinkGeometry, linkGeometry, type Profile } from './link.ts'
import { clasp, claspSpans, type Clasp } from './clasp.ts'
import { dimensions } from '../sizing.ts'
import { disk, extrude, group, polygon, lathe, polishedEdge, geometry, type Point } from './geometry.ts'
import type { Bracelet, Design } from '../design.ts'
import type { CaseMaterials } from './surface.ts'

const firstJoint = 1.29
const braceletRadius = 67
export const endLinkTop = 20.68 + firstJoint - 0.17
const wristZ = -2.64

function fit(parent: Group, distance: number) {
  const piece = group(parent)
  piece.userData.station = distance - firstJoint
  return piece
}

export function hinge(station: number, pitch: number, flex: number, scale = 1) {
  const turn = ((pitch * scale) / braceletRadius) * (1 + flex)
  const row = Math.floor(station / pitch + 1e-8)
  const length = (pitch * Math.sin((row * turn) / 2)) / Math.sin(turn / 2)
  const angle = turn * (row + 0.5)
  const offset = station - row * pitch
  return {
    y: jointY + length * Math.cos((row * turn) / 2) + offset * Math.cos(angle),
    z: wristZ - length * Math.sin((row * turn) / 2) - offset * Math.sin(angle),
    angle,
  }
}

export function articulate(root: Group, links: Bracelet, flex: number) {
  if (links === 'bangle') return
  const pitch = layouts[links].pitch
  const scale = Number(root.userData.scale)
  for (const segment of root.children) {
    const station: unknown = segment.userData.station
    if (typeof station !== 'number') throw new Error('Missing link station')
    const { y, z, angle } = hinge(station, pitch, flex, scale)
    segment.position.y = y
    segment.position.z = z
    segment.rotation.x = -angle
  }
}

function brushOffset(body: BufferGeometry, root: Group, center = root.position.x) {
  const vertices = body.getAttribute('position').count
  const offset = new BufferAttribute(new Float32Array(vertices * 2), 2)
  const station = Number(root.userData.station)
  const x = center + station * 0.037
  for (let i = 0; i < vertices; i++) offset.setXY(i, x, station)
  body.setAttribute('uv', offset)
}

function terraceLink(root: Group, mat: CaseMaterials, step: number, pitch: number, final: boolean) {
  const half = (i: number) => 11.46 - 2.83 * Math.min(i / 7, 1)
  const a = step === 0 ? 9.75 : half(step),
    b = half(step + 1)
  const length = pitch / 2 - 0.284
  const cut = step === 0 ? 0 : 1.32
  const ridge = final ? 0 : 1.32
  const turn = step === 0 ? 1.302 : 0.31
  const corners: Point[] = [
    [-a + 0.284, -length],
    [-4.352, -length],
    [-4.352, -length + cut],
    [-1.762, -length + cut],
    [-1.762, -length],
    [1.762, -length],
    [1.762, -length + cut],
    [4.352, -length + cut],
    [4.352, -length],
    [a - 0.284, -length],
    [a, -length + 0.28],
    [a, -length + turn],
    [b, length - 0.44],
    [b - 0.43, length],
    [4.352, length],
    [4.352, length - ridge],
    [1.762, length - ridge],
    [1.762, length],
    [-1.762, length],
    [-1.762, length - ridge],
    [-4.352, length - ridge],
    [-4.352, length],
    [-b + 0.43, length],
    [-b, length - 0.44],
    [-a, -length + turn],
    [-a, -length + 0.28],
  ]
  const outline = corners.filter(([x, y], i) => x !== corners[i - 1]?.[0] || y !== corners[i - 1]?.[1])
  const link = extrude(root, [mat.satinLink, mat.polishedLink], polygon(outline), -1.24, 2.43, 0.171, 8, 5)
  brushOffset(link.geometry, root)
  polishedEdge(link)
  const face = link.geometry.getAttribute('position')
  const normal = link.geometry.getAttribute('normal')
  const cap = link.geometry.groups[0]
  if (!cap) throw new Error('Missing Terrace plate face')
  let cursor = cap.start + cap.count / 2
  const strip = (left: number, right: number, low = -length, high = length) => {
    const points = outline
      .filter(([x, y]) => x >= left && x <= right && y >= low && y <= high)
      .map(([x, y]) => new Vector2(x, y))
    for (const triangle of ShapeUtils.triangulateShape(points, []))
      for (const index of triangle) {
        const point = points[index]
        if (!point) throw new Error('Missing Terrace vertex')
        face.setXY(cursor++, point.x, point.y)
      }
  }
  const edge = Math.max(a, b)
  strip(-edge, -4.352)
  strip(-4.352, -1.762, -length + cut, length - ridge)
  strip(-1.762, 1.762)
  strip(1.762, 4.352, -length + cut, length - ridge)
  strip(4.352, edge)
  if (cursor !== cap.start + cap.count) throw new Error('Incomplete Terrace plate')
  for (let i = 0; i < face.count; i++) {
    const x = face.getX(i),
      y = face.getY(i)
    const drop = 0.0058 * x ** 2 + 0.022 * y ** 2
    const depth = face.getZ(i) / 2.601
    const nz = normal.getZ(i) / (1 - drop / 2.601)
    normal.setXYZ(i, normal.getX(i) + 0.0116 * x * depth * nz, normal.getY(i) + 0.044 * y * depth * nz, nz)
    face.setZ(i, face.getZ(i) - drop * depth)
  }
  link.geometry.normalizeNormals()
  if (final) return
  for (const sign of [-1, 1]) {
    const bridge = new Mesh(linkGeometry(2.29, 2.67, 'barrel'), mat.accent)
    bridge.position.set(sign * 3.057, pitch / 2, -0.112)
    brushOffset(bridge.geometry, root, bridge.position.x)
    root.add(bridge)
  }
}

type Layout = { pitch: number; widths: number[]; faces: Profile[]; waist: number; closure: Clasp | null }
const layouts: Record<Bracelet, Layout> = {
  riviere: {
    pitch: 3.39,
    widths: [2.84, 2.27, 2.22, 1.67, 2, 1.67, 2.22, 2.27, 2.84],
    faces: ['pearl', 'bead', 'pearl', 'rail', 'cushion'],
    waist: 15.7,
    closure: 'butterfly',
  },
  mosaic: {
    pitch: 4.11,
    widths: [4.75, 1.64, 1.8, 3.62, 1.8, 1.64, 4.75],
    faces: ['flank', 'rail', 'step', 'cushion'],
    waist: 16.2,
    closure: 'butterfly',
  },
  milanese: { pitch: 1.035, widths: [4, 12, 4], faces: ['tile', 'satin'], waist: 17.3, closure: 'mesh' },
  bangle: { pitch: 6, widths: [4, 12, 4], faces: ['flank', 'barrel'], waist: 13.8, closure: null },
  trio: {
    pitch: 5.92,
    widths: [5.76, 8.48, 5.76],
    faces: ['shoulder', 'barrel'],
    waist: 18,
    closure: 'folding',
  },
  taper: { pitch: 5.31, widths: [5.9, 8.2, 5.9], faces: ['flank', 'satin'], waist: 15.3, closure: 'folding' },
  wing: {
    pitch: 5.674,
    widths: [6.45, 7.1, 6.45],
    faces: ['wing', 'facet'],
    waist: 16.4,
    closure: 'folding',
  },
  five: {
    pitch: 4.43,
    widths: [4.44, 2.04, 7.04, 2.04, 4.44],
    faces: ['shoulder', 'rail', 'step'],
    waist: 17.5,
    closure: 'butterfly',
  },
  rice: {
    pitch: 3.75,
    widths: [4.35, 2.26, 2.26, 2.26, 2.26, 2.26, 4.35],
    faces: ['flank', 'bead', 'pearl', 'bead'],
    waist: 16,
    closure: 'butterfly',
  },
  slope: { pitch: 6.56, widths: [5.15, 9.7, 5.15], faces: ['wing', 'ridge'], waist: 17, closure: 'folding' },
  ladder: {
    pitch: 6.99,
    widths: [4.15, 11.7, 4.15],
    faces: ['shoulder', 'rung'],
    waist: 16,
    closure: 'folding',
  },
  seven: {
    pitch: 4.83,
    widths: [3.5, 1.54, 3.14, 3.64, 3.14, 1.54, 3.5],
    faces: ['flank', 'rail', 'step', 'ridge'],
    waist: 17.4,
    closure: 'butterfly',
  },
  terrace: {
    pitch: 5.147,
    widths: [5.648, 2.59, 3.524, 2.59, 5.648],
    faces: ['wing', 'cushion', 'tile'],
    waist: 17.26,
    closure: 'butterfly',
  },
  facet: {
    pitch: 5.59,
    widths: [4.99, 2.43, 5.16, 2.43, 4.99],
    faces: ['wing', 'facet', 'step'],
    waist: 16.8,
    closure: 'butterfly',
  },
  brick: {
    pitch: 3.68,
    widths: [2.5, 5, 5, 5, 2.5],
    faces: ['tile', 'tile', 'tile'],
    waist: 17,
    closure: 'butterfly',
  },
}

function profile(links: Bracelet, column: number) {
  const { widths, faces } = layouts[links]
  const section = faces[Math.min(column, widths.length - 1 - column)]
  if (!section) throw new Error('Missing link profile')
  return section
}

function finish(mat: CaseMaterials, links: Bracelet, column: number, mid: number) {
  const accent = links === 'brick' ? Math.abs(mid) < 3 : column % 2 === 1 && links !== 'milanese'
  if (accent && links !== 'taper' && links !== 'wing' && links !== 'brick') return mat.accent
  if (accent) return [mat.satinAccent, mat.accent]
  if (links === 'rice' && column !== 0 && column !== 6) return mat.polishedLink
  return [mat.satinLink, mat.polishedLink]
}

function advance(links: Bracelet, middle: boolean) {
  if (!middle || ['slope', 'wing', 'terrace', 'ladder', 'brick', 'bangle', 'milanese'].includes(links))
    return 0
  return Math.min(1.68, layouts[links].pitch * 0.32)
}

const meshLead = 1.061
const meshTail = 1.041
export const springBarY = 20.9
const jointY = 20.68 + firstJoint

export function braceletFit(links: Bracelet, caliber: Design['caliber']) {
  const { pitch: scale, depth } = dimensions(caliber)
  const { pitch, closure } = layouts[links]
  if (!closure) throw new Error('An open cuff has no fastening')
  const [a, b] = claspSpans[closure]
  const projected = (station: number) =>
    Math.hypot(
      scale * Math.cos((station * scale) / braceletRadius),
      depth * Math.sin((station * scale) / braceletRadius),
    )
  const lead = links === 'milanese' ? meshLead + meshTail - pitch : 0
  const target = 150
  let length = 2 * (jointY - springBarY + lead) * scale
  let previous = { count: 0, length: 0, station: 0 }
  for (let count = 1; ; count++) {
    const station = count * pitch + lead
    length += 2 * pitch * projected(station - pitch / 2)
    const fitted = length + (a + b) * projected(station)
    const next = { count, length: fitted, station }
    if (fitted >= target) return fitted - target < target - previous.length ? next : previous
    previous = next
  }
}

export function endLink(parent: Group, mat: CaseMaterials, seat: (x: number) => number, links: Bracelet) {
  const root = group(parent, 0, 0, wristZ)
  const { widths, pitch } = layouts[links]
  let left = -10
  for (const [i, width] of widths.entries()) {
    const mid = left + width / 2
    left += width
    const center = i % 2 === 1
    const projection = links === 'ladder' && center ? pitch * 0.215 : advance(links, center)
    const end = endLinkTop + 0.121 + projection
    const body = fittedLinkGeometry(width, mid, end, seat, profile(links, i))
    root.add(new Mesh(body, finish(mat, links, i, mid)))
  }
  return root
}

function woven(chain: Group, mat: CaseMaterials, rows: number) {
  const pitch = layouts.milanese.pitch
  const turns = 17
  const segments = turns * 14
  const sides = 7
  for (const hand of [1, -1]) {
    const points = Array.from({ length: segments + 1 }, (_, i) => {
      const t = i / segments,
        a = t * 2 * Math.PI * turns * hand
      const z = 0.719 * Math.sin(a) * (1 + 0.36 * Math.cos(a) ** 2)
      return new Vector3(19.78 * (t - 0.5), 0.763 * Math.cos(a), z)
    })
    const coil = new TubeGeometry(new CatmullRomCurve3(points), segments, 0.225, sides)
    const lastRing = segments * (sides + 1)
    const normal = coil.getAttribute('normal')
    for (const end of [0, segments]) {
      const tangent = coil.tangents[end]
      if (!tangent) throw new Error('Missing wire tangent')
      const cut = tangent.clone().multiplyScalar(end === 0 ? -1 : 1)
      for (let j = 0; j <= sides; j++) normal.setXYZ(end * (sides + 1) + j, cut.x, cut.y, cut.z)
    }
    if (!coil.index) throw new Error('Missing wire faces')
    const faces = Array.from(coil.index.array)
    for (let j = 1; j < sides - 1; j++) faces.push(0, j, j + 1, lastRing, lastRing + j + 1, lastRing + j)
    coil.setIndex(faces)
    for (let i = hand === 1 ? 0 : 1; i < rows; i += 2) {
      const row = fit(chain, firstJoint + meshLead + pitch * i)
      row.scale.x = 1 - 0.135 * Math.min(i / 26, 1)
      row.add(new Mesh(coil, mat.polishedLink))
    }
  }
}

function cuff(chain: Group, mat: CaseMaterials, caliber: Design['caliber'], offset: number) {
  const { pitch, depth } = dimensions(caliber)
  const mount = (jointY + offset) * pitch
  const outer = Math.max(32 + 3 * pitch, mount + 8)
  const drop = 36 + 6 * pitch
  const tip = 14 + 4.5 * pitch
  const start = new Vector2(mount + 0.089 * pitch, 0)
  const elbow = new Vector2(outer, drop * 0.48)
  const finish = new Vector2(tip, drop)
  const shoulder = new CubicBezierCurve(
    start,
    new Vector2(mount + (outer - mount) * 0.57, 0),
    new Vector2(outer, drop * 0.19),
    elbow,
  )
  const returnBend = new CubicBezierCurve(
    elbow,
    new Vector2(outer, drop * 0.79),
    new Vector2(tip + (outer - tip) * 0.55, drop),
    finish,
  )
  const sections = 48
  const steps = 108
  for (const inlay of [false, true]) {
    const xyz: number[] = [],
      triangles: number[] = []
    const section = (t: number, swell: number) => {
      const curve = t < 0.5 ? shoulder : returnBend
      const u = t < 0.5 ? t * 2 : t * 2 - 1
      const center = curve.getPoint(u)
      const tangent = curve.getTangent(u)
      const taper = 0.46 + 0.54 * Math.exp(-7.5 * t) + 0.088 * t ** 9
      const first = xyz.length / 3
      for (let i = 0; i < sections; i++) {
        const angle = (i * Math.PI * 2) / sections
        const x = Math.cos(angle),
          z = Math.sin(angle)
        const round = inlay ? 1 : (x ** 4 + z ** 4) ** -0.25
        const height = (inlay ? 1.09 + 0.58 * z * swell : 1.28 * round * z * swell) * depth
        xyz.push(
          (inlay ? 5.92 : 9.94) * taper * swell * round * x,
          (center.x + height * tangent.y) / pitch - offset,
          wristZ + (height * tangent.x - center.y) / depth,
        )
        if (!first) continue
        const p = first + i,
          q = first + ((i + 1) % sections)
        triangles.push(p - sections, p, q, p - sections, q, q - sections)
      }
    }
    const end = inlay ? 0.957 : 1
    section(0, 0.965)
    for (let i = 0; i <= steps; i++) section(0.002 + ((end - 0.036) * i) / steps, 1)
    for (let i = 1; i <= 12; i++) {
      const a = (i * Math.PI) / 25
      section(end - 0.034 * (1 - Math.sin(a)), Math.cos(a))
    }
    const last = xyz.length / 3 - sections
    for (let i = 2; i < sections; i++) triangles.push(0, i - 1, i, last, last + i, last + i - 1)
    group(chain).add(new Mesh(geometry(xyz, triangles), inlay ? mat.accent : mat.satinLink))
  }
}

export function bracelet(
  parent: Group,
  mat: CaseMaterials,
  links: Bracelet,
  caliber: Design['caliber'] = 'manual',
  offset = 0,
) {
  const assembly = group(parent)
  const { widths, pitch, waist } = layouts[links]
  const { pitch: scale } = dimensions(caliber)
  assembly.userData.scale = scale
  if (links === 'bangle') {
    cuff(assembly, mat, caliber, offset)
    return assembly
  }
  const { count } = braceletFit(links, caliber)
  if (links === 'milanese') {
    woven(assembly, mat, count)
    articulate(assembly, links, 0)
    return assembly
  }
  const rivet = new Group()
  lathe(
    rivet,
    mat.brushed,
    [
      [0.416, -0.041],
      [0.416, 0.007],
      [0.389, 0.023],
      [0.318, 0.023],
      [0.305, 0.005],
      [0.305, -0.041],
    ],
    40,
  )
  lathe(
    rivet,
    mat.polishedLink,
    [
      [0.283, -0.042],
      [0.283, -0.01],
      [0.246, 0.004],
      [0, 0.006],
    ],
    40,
  )
  const taperLength = links === 'taper' ? 6 : 8
  function taperAt(station: number) {
    const t = Math.max(0, Math.min(station / (taperLength * pitch), 1))
    return 1 - (1 - waist / 20) * t * t * (3 - 2 * t)
  }
  function link(root: Group, column: number, mid: number, width: number, length: number) {
    const station = Number(root.userData.station)
    const body = linkGeometry(width, length, profile(links, column), Math.sign(mid))
    root.position.x = mid * taperAt(station)
    brushOffset(body, root)
    const pos = body.getAttribute('position')
    const normal = body.getAttribute('normal')
    const wing = links === 'wing'
    const shaped = links === 'facet' || links === 'mosaic'
    for (let i = 0; i < pos.count; i++) {
      const u = mid + pos.getX(i)
      let t = station + pos.getY(i)
      let nx = normal.getX(i),
        ny = normal.getY(i)
      if (wing || links === 'slope') {
        const atStart = t / 2.8,
          atEnd = (count * pitch - t - 0.35) / 4
        const amount = Math.max(0, Math.min(1, atStart, atEnd))
        const gradient = amount <= 0 || amount === 1 ? 0 : atStart < 1 ? 1 / 2.8 : -1 / 4
        const slope = wing ? (Math.abs(u) < 3.55 ? 0.454 : -0.218) : 0.235
        const dy = slope * Math.abs(u) + (wing && slope < 0 ? 3.55 * 0.672 : 0)
        t += dy * amount
        ny /= 1 + dy * gradient
        nx -= slope * Math.sign(u) * amount * ny
      }
      let x = u
      if (shaped) {
        const phase = (t * 2 * Math.PI) / pitch
        const facet = links === 'facet'
        const shift = facet ? 0.092 * Math.sin(phase) : 0.05 * (1 - Math.cos(phase))
        const derivative =
          ((2 * Math.PI) / pitch) * (facet ? 0.092 * Math.cos(phase) : 0.05 * Math.sin(phase))
        const envelope = u * (1 - (u * u) / 100)
        x += envelope * shift
        nx /= 1 + shift * (1 - (3 * u * u) / 100)
        ny -= nx * envelope * derivative
      }
      const taper = taperAt(t)
      const v = Math.max(0, Math.min(t / (pitch * taperLength), 1))
      const gradient = (6 * v * (1 - v) * (waist / 20 - 1)) / (pitch * taperLength)
      nx /= taper
      ny -= nx * x * gradient
      pos.setXY(i, x * taper - root.position.x, t - station)
      normal.setXY(i, nx, ny)
    }
    body.normalizeNormals()
    root.add(new Mesh(body, finish(mat, links, column, mid)))
  }
  for (let i = 0; i < count; i++) {
    let x = -10
    if (links === 'terrace') {
      const plate = fit(assembly, firstJoint + (i + 0.5) * pitch)
      terraceLink(plate, mat, i, pitch, i === count - 1)
    } else {
      const course = links === 'brick' && i % 2 ? [5, 5, 5, 5] : widths
      for (const [column, width] of course.entries()) {
        const center = column % 2 === 1
        const shift =
          !center || links === 'ladder' || links === 'brick'
            ? 0
            : pitch * (links === 'slope' ? 0.08 : links === 'wing' ? -0.285 : 0.42)
        const start = i * pitch + firstJoint + (i > 0 ? shift : advance(links, center))
        const end = (i + 1) * pitch + firstJoint + (i === count - 1 ? 0 : shift)
        const piece = fit(assembly, (start + end) / 2)
        link(piece, column, x + width / 2, width, (end - start) * (links === 'ladder' && center ? 0.57 : 1))
        x += width
      }
    }
    const joint = i * pitch + firstJoint
    const offset = links === 'slope' && i > 0 ? 2.32 : links === 'ladder' ? pitch * 0.24 : 0
    const half =
      links === 'terrace'
        ? i === 0
          ? 9.73
          : 11.33 - 2.83 * Math.min(i / 7, 1)
        : 9.92 * taperAt(i * pitch + 0.6 + offset)
    const pin = fit(assembly, joint + 0.6 + offset)
    pin.rotation.y = Math.PI / 2
    disk(pin, mat.polishedLink, 0.375, -half, half * 2, 0.047, 24)
    if (links === 'rice' || links === 'riviere')
      disk(pin, mat.brushed, i === 0 ? 0.516 : 0.946, -half + 0.35, 2 * half - 0.7, 0.04, 28)
    for (const sign of [-1, 1]) {
      const cap = rivet.clone()
      cap.position.z = sign * (half + 0.023)
      cap.rotation.y = sign === 1 ? 0 : Math.PI
      pin.add(cap)
    }
  }
  articulate(assembly, links, 0)
  return assembly
}

export function braceletPair(
  parent: Group,
  mat: CaseMaterials,
  links: Bracelet,
  caliber: Design['caliber'],
  offset = 0,
) {
  const upper = bracelet(parent, mat, links, caliber, offset)
  const lower = upper.clone()
  const { closure, waist } = layouts[links]
  if (closure) {
    const { station } = braceletFit(links, caliber)
    for (const half of [upper, lower]) {
      const fastening = fit(half, firstJoint + station)
      fastening.scale.x = waist / 17.2
      clasp(fastening, mat, closure, half === upper)
      articulate(half, links, 0)
    }
  }
  return { upper, lower }
}
