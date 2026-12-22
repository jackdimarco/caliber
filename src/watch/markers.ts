import { Float32BufferAttribute, Mesh, Vector2 } from 'three'
import type { Group, Material } from 'three'
import { tau } from '../mechanics.ts'
import { facets, geometry, place, type Point, type Vertex } from './geometry.ts'

type Border = { at: (distance: number) => Vector2; normal: Vector2 }[]

function circle(radius: number): Border {
  return Array.from({ length: 64 }, (_, i) => {
    const a = (tau * i) / 64
    const normal = new Vector2(Math.cos(a), Math.sin(a))
    return { normal, at: (d: number) => normal.clone().multiplyScalar(radius - d) }
  })
}

function surround(points: readonly Point[], corner: number): Border {
  const border: Border = []
  const vertices = points.map(([x, y]) => new Vector2(x, y))
  const edges = vertices.map((v, i) => {
    const next = vertices[(i + 1) % vertices.length]
    if (!next) throw new Error('Missing marker edge')
    return new Vector2(next.y - v.y, v.x - next.x).normalize()
  })
  for (const [i, v] of vertices.entries()) {
    const a = edges.at(i - 1),
      b = edges[i]
    if (!a || !b || a.cross(b) <= 0) throw new RangeError('Markers require a convex counterclockwise outline')
    const inward = a
      .clone()
      .add(b)
      .multiplyScalar(-1 / (1 + a.dot(b)))
    for (let j = 0; j <= 5; j++) {
      const normal = a
        .clone()
        .lerp(b, j / 5)
        .normalize()
      border.push({
        normal,
        at: (d: number) =>
          v
            .clone()
            .addScaledVector(inward, d + corner)
            .addScaledVector(normal, corner),
      })
    }
  }
  return border
}

function press(parent: Group, material: Material, border: Border, section: readonly Point[], edge: number) {
  const xyz: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    triangles: number[] = []
  const count = border.length
  const directions = section.slice(1).map(([d, z], i) => {
    const from = section[i]
    if (!from) throw new Error('Missing marker profile')
    return new Vector2(z - from[1], d - from[0]).normalize()
  })
  for (const [i, [d, z]] of section.entries()) {
    const incoming = directions[i - 1] ?? new Vector2(0, -1)
    const outgoing = directions[i] ?? new Vector2(0, 1)
    const slope = incoming.clone().add(outgoing).normalize()
    for (const [j, { at, normal }] of border.entries()) {
      const q = at(d)
      xyz.push(q.x, q.y, z)
      normals.push(normal.x * slope.x, normal.y * slope.x, slope.y)
      uv.push(Math.max(0, d - edge), 1)
      if (!i) continue
      const a = (i - 1) * count + j,
        b = (i - 1) * count + ((j + 1) % count)
      triangles.push(a, b, a + count, a + count, b, b + count)
    }
  }
  const last = (section.length - 1) * count
  for (let j = 1; j < count - 1; j++) triangles.push(0, j + 1, j, last, last + j, last + j + 1)
  const geo = geometry(xyz, triangles, normals)
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return place(parent, new Mesh(geo, material))
}

function cup(parent: Group, metal: Material, lume: Material, border: Border, width: number) {
  const bed = 0.215
  const body = press(
    parent,
    metal,
    border,
    [
      [0.38 * width, 0],
      [0.15 * width, 0.019],
      [0, 0.056],
      [0, 0.218],
      [0.027 * width, 0.246],
      [0.12 * width, 0.269],
      [0.43 * width, 0.313],
      [0.51 * width, 0.324],
      [0.61 * width, 0.328],
      [0.82 * width, 0.328],
      [0.92 * width, 0.319],
      [width, 0.299],
      [width, bed],
    ],
    0,
  )
  const roll = Math.min(0.094, 0.5 * width)
  const fill = press(
    parent,
    lume,
    border,
    [
      [width, bed],
      [width, 0.292],
      [width + 0.1 * roll, 0.308],
      [width + 0.28 * roll, 0.322],
      [width + 0.59 * roll, 0.333],
      [width + roll, 0.339],
      [width + 1.6 * roll, 0.342],
    ],
    width,
  )
  return { body, fill }
}

export function roundMarker(parent: Group, metal: Material, lume: Material, radius: number, width: number) {
  return cup(parent, metal, lume, circle(radius), width)
}

export function barMarker(
  parent: Group,
  metal: Material,
  lume: Material,
  start: number,
  end: number,
  w: number,
  width: number,
) {
  const outline: Point[] = [
    [-w * 0.916, start],
    [w * 0.916, start],
    [w, end],
    [-w, end],
  ]
  return cup(parent, metal, lume, surround(outline, 0.05), width)
}

export function triangleMarker(
  parent: Group,
  metal: Material,
  lume: Material,
  base: number,
  tip: number,
  w: number,
) {
  const half = Math.sign(tip - base) * w
  return cup(
    parent,
    metal,
    lume,
    surround(
      [
        [-half, base],
        [half, base],
        [0, tip],
      ],
      0.056,
    ),
    0.184,
  )
}

export function handFill(parent: Group, lume: Material, outline: readonly Point[], floor = 0.027) {
  return press(
    parent,
    lume,
    surround(outline, 0.017),
    [
      [0, floor],
      [0.003, floor + 0.013],
      [0.011, floor + 0.022],
      [0.024, floor + 0.028],
      [0.044, floor + 0.031],
      [0.067, floor + 0.032],
    ],
    0,
  )
}

export function cutIndex(parent: Group, mat: Material, x: number, start: number, w: number, taper = 0.78) {
  const end = 14.96
  const faces: Vertex[][] = []
  const belt = (scale: number, z: number, cut: number): Vertex[] => [
    [x - w * taper * scale, start + cut, z],
    [x + w * taper * scale, start + cut, z],
    [x + w * scale, end - cut, z],
    [x - w * scale, end - cut, z],
  ]
  const bottom = belt(0.86, 0, 0.045)
  faces.push(bottom.toReversed())
  let rim = bottom
  for (const top of [
    belt(0.98, 0.034, 0.009),
    belt(1, 0.137, 0),
    belt(0.985, 0.163, 0.009),
    belt(0.868, 0.206, 0.058),
  ]) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      const a = rim[i],
        b = rim[j],
        c = top[j],
        d = top[i]
      if (!a || !b || !c || !d) throw new Error('Missing marker corner')
      faces.push([a, b, c, d])
    }
    rim = top
  }
  const [a, b, c, d] = rim
  if (!a || !b || !c || !d) throw new Error('Missing marker face')
  const height = 0.266 + 0.128 * Math.min(1, w / 0.31)
  const span = Math.min(0.048, 0.175 * w)
  const e: Vertex = [x - span * taper, start + 0.247, height]
  const f: Vertex = [x + span * taper, start + 0.247, height]
  const g: Vertex = [x + span, end - 0.247, height]
  const h: Vertex = [x - span, end - 0.247, height]
  const shoulder = (v: Vertex, ridge: Vertex): Vertex => [
    v[0] * 0.77 + ridge[0] * 0.23,
    v[1] * 0.77 + ridge[1] * 0.23,
    0.206 + (height - 0.206) * 0.41,
  ]
  const i = shoulder(a, e),
    j = shoulder(b, f),
    k = shoulder(c, g),
    l = shoulder(d, h)
  faces.push(
    [a, b, j, i],
    [b, c, k, j],
    [c, d, l, k],
    [d, a, i, l],
    [i, j, f, e],
    [j, k, g, f],
    [k, l, h, g],
    [l, i, e, h],
    [e, f, g, h],
  )
  return facets(parent, mat, faces)
}
