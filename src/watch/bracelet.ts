import { Group, Mesh, CatmullRomCurve3, TubeGeometry, Vector3 } from 'three'
import { fittedLinkGeometry, linkGeometry } from './link.ts'
import {
  appliedMark,
  disk,
  extrude,
  group,
  polygon,
  lathe,
  polishedEdge,
  geometry,
  type Point,
} from './geometry.ts'
import type { Bracelet } from '../design.ts'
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

export function hinge(station: number, pitch: number, flex: number) {
  const turn = (pitch / braceletRadius) * (1 + flex)
  const row = Math.floor(station / pitch + 1e-8)
  const length = (pitch * Math.sin((row * turn) / 2)) / Math.sin(turn / 2)
  const angle = turn * (row + 0.5)
  const offset = station - row * pitch
  return {
    y: 20.68 + firstJoint + length * Math.cos((row * turn) / 2) + offset * Math.cos(angle),
    z: wristZ - length * Math.sin((row * turn) / 2) - offset * Math.sin(angle),
    angle,
  }
}

export function articulate(root: Group, links: Bracelet, flex: number) {
  if (links === 'bangle') return
  const pitch = layouts[links].pitch
  for (const segment of root.children) {
    const station: unknown = segment.userData.station
    if (typeof station !== 'number') throw new Error('Missing link station')
    const { y, z, angle } = hinge(station, pitch, flex)
    segment.position.y = y
    segment.position.z = z
    segment.rotation.x = -angle
  }
}

function foldingClasp(root: Group, mat: CaseMaterials) {
  const cover = new Mesh(linkGeometry(17.29, 13.86, false, false), [mat.linear, mat.mirror])
  root.add(cover)
  appliedMark(root, mat.mirror, 1.87, 0.163).position.z = 1.372
  const blade = polygon([
    [-6.62, -6.48],
    [6.62, -6.48],
    [6.62, 6.02],
    [5.78, 6.62],
    [-5.78, 6.62],
    [-6.62, 6.02],
  ])
  blade.holes.push(
    polygon([
      [-4.35, -4.73],
      [-4.35, 4.18],
      [4.35, 4.18],
      [4.35, -4.73],
    ]),
  )
  extrude(root, mat.brushed, blade, -2.04, 0.624, 0.078, 8, 3)
  for (const sign of [-1, 1]) {
    const pusher = group(root, 8.41 * sign, 1.09, -0.14)
    pusher.rotation.y = (sign * Math.PI) / 2
    extrude(
      pusher,
      mat.mirror,
      polygon([
        [-0.61, -1.74],
        [0.61, -1.74],
        [0.61, 1.74],
        [-0.61, 1.74],
      ]),
      -0.18,
      0.65,
      0.109,
      8,
      3,
    )
    const axle = group(root, 0, 5.769 * sign, -0.82)
    axle.rotation.y = Math.PI / 2
    disk(axle, mat.mirror, 0.423, -8.68, 17.36, 0.066, 32)
    const channel = group(root, 6.72 * sign, 0, 1.141)
    channel.rotation.y = sign * 0.059
    extrude(
      channel,
      mat.mirror,
      polygon([
        [-0.249, -6.29],
        [0.249, -6.29],
        [0.249, 6.29],
        [-0.249, 6.29],
      ]),
      -0.21,
      0.41,
      0.064,
      8,
      3,
    )
  }
}
function terraceLink(root: Group, mat: CaseMaterials, step: number, pitch: number, final: boolean) {
  const half = (i: number) => 11.46 - 2.83 * Math.min(i / 7, 1)
  const a = step === 0 ? 9.75 : half(step),
    b = half(step + 1)
  const length = pitch / 2 - 0.284
  const cut = step === 0 ? 0 : 1.047
  const ridge = final ? 0 : 1.047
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
  const outline = polygon(
    corners.filter(([x, y], i) => x !== corners[i - 1]?.[0] || y !== corners[i - 1]?.[1]),
  )
  const link = extrude(root, [mat.linear, mat.mirror], outline, -1.24, 2.43, 0.171, 8, 5)
  const face = link.geometry.getAttribute('position')
  for (let i = 0; i < face.count; i++) {
    const offset = Math.max(0, Math.abs(face.getX(i)) - 4.39)
    face.setZ(i, face.getZ(i) - 0.046 * offset * Math.max(0, face.getZ(i) / 2.601))
  }
  polishedEdge(link)
  if (final) return
  for (const sign of [-1, 1]) {
    const bridge = new Mesh(linkGeometry(2.357, 2.552, true, false), mat.accent)
    bridge.position.set(sign * 3.057, pitch / 2, -0.312)
    root.add(bridge)
  }
}

const layouts = {
  riviere: { pitch: 3.39, widths: [2.84, 2.27, 2.22, 1.67, 2, 1.67, 2.22, 2.27, 2.84] },
  mosaic: { pitch: 3.86, widths: [4.75, 1.64, 1.8, 3.62, 1.8, 1.64, 4.75] },
  milanese: { pitch: 1.18, widths: [4, 12, 4] },
  bangle: { pitch: 6, widths: [4, 12, 4] },
  trio: { pitch: 5.92, widths: [5.76, 8.48, 5.76] },
  taper: { pitch: 5.31, widths: [5.9, 8.2, 5.9] },
  wing: { pitch: 5.674, widths: [6.45, 7.1, 6.45] },
  five: { pitch: 4.43, widths: [4.44, 2.04, 7.04, 2.04, 4.44] },
  rice: { pitch: 3.75, widths: [4.35, 2.26, 2.26, 2.26, 2.26, 2.26, 4.35] },
  slope: { pitch: 6.56, widths: [5.15, 9.7, 5.15] },
  ladder: { pitch: 6.99, widths: [4.15, 11.7, 4.15] },
  seven: { pitch: 4.83, widths: [3.5, 1.54, 3.14, 3.64, 3.14, 1.54, 3.5] },
  terrace: { pitch: 5.147, widths: [5.648, 2.59, 3.524, 2.59, 5.648] },
  facet: { pitch: 5.59, widths: [4.99, 2.43, 5.16, 2.43, 4.99] },
  brick: { pitch: 3.975, widths: [2.95, 4.51, 5.08, 4.51, 2.95] },
} satisfies Record<Bracelet, { pitch: number; widths: number[] }>

function advance(links: Bracelet, middle: boolean) {
  if (links === 'bangle' || links === 'milanese') return 0
  if (!middle || links === 'slope' || links === 'wing' || links === 'terrace' || links === 'ladder') return 0
  return Math.min(1.68, layouts[links].pitch * 0.32)
}

function satin(links: Bracelet) {
  return links === 'taper' || links === 'wing'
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
    const finish = center ? (satin(links) ? 'satin' : 'polished') : 'brushed'
    const body = fittedLinkGeometry(width, mid, end, seat, finish, links === 'rice' || links === 'riviere')
    const face = center ? (satin(links) ? mat.satinAccent : mat.accent) : mat.linear
    root.add(new Mesh(body, [face, center ? mat.accent : mat.mirror]))
  }
  return root
}

function woven(chain: Group, mat: CaseMaterials) {
  const pitch = layouts.milanese.pitch
  const rows = 68
  for (const hand of [1, -1]) {
    const points = Array.from({ length: 281 }, (_, i) => {
      const t = i / 280,
        a = t * Math.PI * 34 * hand
      return new Vector3(19.78 * (t - 0.5), 0.791 * Math.cos(a), 0.812 * Math.sin(a))
    })
    const coil = new TubeGeometry(new CatmullRomCurve3(points), 280, 0.217, 7)
    for (let i = hand === 1 ? 0 : 1; i < rows; i += 2) {
      const row = fit(chain, firstJoint + 1.081 + pitch * i)
      row.scale.x = 1 - 0.135 * Math.min(i / 26, 1)
      row.add(new Mesh(coil, mat.mirror))
    }
  }
  const clasp = fit(chain, firstJoint + pitch * rows + 7.65)
  clasp.name = 'clasp'
  foldingClasp(clasp, mat)
  articulate(chain, 'milanese', 0)
}

function cuff(chain: Group, mat: CaseMaterials) {
  const radius = 38,
    steps = 120,
    sections = 40
  for (const side of [-1, 0, 1]) {
    const xyz: number[] = [],
      triangles: number[] = []
    const section = (distance: number, swell: number) => {
      const theta = distance / radius
      const taper = 0.69 + 0.31 * Math.exp(-distance * 0.088)
      const start = xyz.length / 3
      for (let i = 0; i < sections; i++) {
        const angle = (i * Math.PI * 2) / sections
        const x = Math.cos(angle),
          z = Math.sin(angle)
        const curve = swell * (Math.abs(x) ** 5 + Math.abs(z) ** 5) ** -0.2
        const half = side === 0 ? 5.946 : 1.946
        const reach = radius + curve * z * (side === 0 ? 1.46 : 1.317)
        xyz.push(
          (side * 8 + curve * x * half) * taper,
          20.68 + firstJoint + reach * Math.sin(theta),
          wristZ - radius + reach * Math.cos(theta),
        )
        if (start === 0) continue
        const p = start + i,
          q = start + ((i + 1) % sections)
        triangles.push(p - sections, p, q, p - sections, q, q - sections)
      }
    }
    section(0.089, 0.913)
    section(0.13, 0.971)
    for (let i = 0; i <= steps; i++) section(0.245 + (73.4 * i) / steps, 1)
    section(73.751, 0.976)
    section(73.822, 0.902)
    const last = xyz.length / 3 - sections
    for (let i = 2; i < sections; i++) triangles.push(0, i - 1, i, last, last + i, last + i - 1)
    group(chain).add(new Mesh(geometry(xyz, triangles), side === 0 ? mat.accent : mat.mirror))
  }
}

export function bracelet(parent: Group, mat: CaseMaterials, links: Bracelet) {
  const assembly = group(parent)
  const { widths, pitch } = layouts[links]
  if (links === 'milanese' || links === 'bangle') {
    if (links === 'milanese') woven(assembly, mat)
    else cuff(assembly, mat)
    return assembly
  }
  const count = Math.round(84 / pitch)
  const taperAt = (i: number) =>
    1 - (links === 'taper' ? 0.237 * Math.min(i / 6, 1) : 0.14 * Math.min(i / 8, 1))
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
    mat.mirror,
    [
      [0.283, -0.042],
      [0.283, -0.01],
      [0.246, 0.004],
      [0, 0.006],
    ],
    40,
  )
  function link(root: Group, width: number, length: number, polish: boolean) {
    const satinFace = satin(links)
    const body = linkGeometry(width, length, polish && !satinFace, links === 'rice' || links === 'riviere')
    if (links === 'facet') {
      const pos = body.getAttribute('position'),
        normal = body.getAttribute('normal')
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) + root.position.x
        const t = Number(root.userData.station) + pos.getY(i)
        const ease = Math.max(0, Math.min(t / pitch, 1, count - t / pitch))
        const ramp = t < pitch ? 1 : t > pitch * (count - 1) ? -1 : 0
        const phase = (t * 2 * Math.PI) / pitch
        const shift = 0.048 * Math.sin(phase) * ease
        const dx = (0.048 / pitch) * (2 * Math.PI * Math.cos(phase) * ease + Math.sin(phase) * ramp)
        const envelope = u * (1 - (u * u) / 100)
        const nx = normal.getX(i) / (1 + shift * (1 - (3 * u * u) / 100))
        pos.setX(i, pos.getX(i) + envelope * shift)
        normal.setXY(i, nx, normal.getY(i) - nx * envelope * dx)
      }
      body.normalizeNormals()
    }
    if ((links === 'slope' || links === 'wing') && width < 12) {
      const position = body.getAttribute('position')
      const normals = body.getAttribute('normal')
      for (let i = 0; i < position.count; i++) {
        const u = root.position.x + position.getX(i),
          v = position.getY(i)
        const distance = Number(root.userData.station) + v
        const atStart = distance / 2,
          atEnd = (count * pitch - distance) / 3
        const amount = Math.max(0, Math.min(1, atStart, atEnd))
        const gradient = amount <= 0 || amount === 1 ? 0 : atStart < 1 ? 0.5 : -1 / 3
        const wing = links === 'wing'
        const slope = wing ? (Math.abs(u) < 3.55 ? 0.396 : -0.178) : 0.169
        const dy = slope * Math.abs(u) + (wing && slope < 0 ? 3.55 * 0.574 : 0)
        position.setY(i, v + dy * amount)
        const ny = normals.getY(i) / (1 + dy * gradient)
        normals.setXY(i, normals.getX(i) - slope * Math.sign(u) * amount * ny, ny)
      }
      body.normalizeNormals()
    }
    root.add(
      new Mesh(
        body,
        polish ? (satinFace ? [mat.satinAccent, mat.accent] : mat.accent) : [mat.linear, mat.mirror],
      ),
    )
  }
  for (let i = 0; i < count; i++) {
    let x = -10
    if (links === 'terrace') {
      const plate = fit(assembly, firstJoint + (i + 0.5) * pitch)
      terraceLink(plate, mat, i, pitch, i === count - 1)
    } else
      for (const [column, width] of widths.entries()) {
        const center = column % 2 === 1
        const shift =
          links === 'ladder'
            ? 0
            : center
              ? pitch * (links === 'slope' ? 0.08 : links === 'wing' ? -0.285 : 0.42)
              : 0
        const start = i * pitch + firstJoint + (i > 0 ? shift : advance(links, center))
        const end = (i + 1) * pitch + firstJoint + (i === count - 1 ? 0 : shift)
        const piece = fit(assembly, (start + end) / 2)
        const taper = taperAt(i)
        piece.position.x = (x + width / 2) * taper
        link(piece, width * taper, (end - start) * (links === 'ladder' && center ? 0.57 : 1), center)
        x += width
      }
    const half = links === 'terrace' ? (i === 0 ? 9.73 : 11.33 - 2.83 * Math.min(i / 7, 1)) : 9.9 * taperAt(i)
    const joint = i * pitch + firstJoint
    const offset = links === 'slope' && i > 0 ? 0.169 * half : links === 'ladder' ? pitch * 0.24 : 0
    const pin = fit(assembly, joint + 0.6 + offset)
    pin.rotation.y = Math.PI / 2
    disk(pin, mat.mirror, 0.375, -half, half * 2, 0.047, 24)
    if (links === 'rice' || links === 'riviere')
      disk(pin, mat.brushed, i === 0 ? 0.516 : 0.946, -half + 0.35, 2 * half - 0.7, 0.04, 28)
    for (const sign of [-1, 1]) {
      const cap = rivet.clone()
      cap.position.z = sign * (half + 0.023)
      cap.rotation.y = sign === 1 ? 0 : Math.PI
      pin.add(cap)
    }
  }
  const clasp = fit(assembly, pitch * count + firstJoint + 6.86)
  clasp.name = 'clasp'
  foldingClasp(clasp, mat)
  articulate(assembly, links, 0)

  return assembly
}
